import Item from '../../models/Item.js'
import { getEmbeddings, embeddingsConfigured } from './embeddings.js'
import { nearestChunks } from './vectorStore.js'
import { SEMANTIC } from './config.js'
import { queryTerms } from '../search/tokenize.js'
import { findAnchor, makeSnippet, pageAt } from '../search/documentSearch.js'

/**
 * RETRIEVER step: question in, the most relevant saved items out.
 *
 * 1. Embed the query (RETRIEVAL_QUERY) and ask the vector store for the
 *    nearest chunks of THIS user only. They come back decrypted.
 * 2. Several chunks can come from the same item, so group them by itemId and
 *    keep each item's best chunk.
 * 3. Load the real Items through Mongoose (decrypted) with the normal filters
 *    (not deleted, not archived, type, tag, space). Mongo is the source of truth,
 *    so an item archived or moved a second ago is handled correctly.
 *
 * Returns [{ item, score, match? }] — `match` (page + snippet) only for PDF pages.
 */
export async function semanticSearch({ userId, query, itemFilter, limit = 40 }) {
  if (!embeddingsConfigured()) throw new Error('semantic search needs GEMINI_API_KEY')
  const queryVector = await getEmbeddings().embedQuery(query)

  // Fetch more chunks than we need: several may belong to one item, and some
  // items may get filtered out in step 3.
  const chunks = await nearestChunks({ userId, queryVector, k: Math.min(limit * 4, 200) })
  if (!chunks.length) return []

  // Best chunk per item, above the floor
  const best = new Map()
  for (const chunk of chunks) {
    if (chunk.score < SEMANTIC.minScore) continue
    const id = String(chunk.itemId)
    if (!best.has(id) || best.get(id).score < chunk.score) best.set(id, chunk)
  }
  if (!best.size) return []

  // Apply the item filters first (a deleted or archived item mustn't set the bar),
  // then keep only results that aren't far below the best remaining hit
  const items = await Item.find({ ...itemFilter, _id: { $in: [...best.keys()] } })
  const terms = queryTerms(query)
  const scored = items
    .map(item => ({ item, chunk: best.get(String(item._id)) }))
    .sort((a, b) => b.chunk.score - a.chunk.score)
  const cutoff = (scored[0]?.chunk.score ?? 0) - SEMANTIC.relativeWindow
  const ranked = scored
    .filter(s => s.chunk.score >= cutoff)
    .slice(0, limit)
    .map(({ item, chunk }) => {
      const out = { item, score: chunk.score }
      if (chunk.kind === 'page') {
        // Show which page of the PDF matched, anchored on a query word if it has one
        const at = findAnchor(chunk.text, terms, query)
        const page = pageAt(chunk, at)
        out.match = { pageStart: page, pageEnd: page, snippet: makeSnippet(chunk.text, terms, at), terms, semantic: true }
      }
      return out
    })

  // Handy while tuning SEMANTIC_MIN_SCORE: scores only, never text
  console.log(`[semantic] ${ranked.length} items; top scores: ${ranked.slice(0, 5).map(r => r.score.toFixed(3)).join(', ')}`)
  return ranked
}
