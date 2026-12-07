import mongoose from 'mongoose'
import Item from '../../models/Item.js'
import { getVectorStore } from './vectorStore.js'
import { SEMANTIC } from './config.js'

/**
 * RETRIEVER step: question in, the most relevant saved items out.
 *
 * 1. The vector store embeds the query (RETRIEVAL_QUERY) and asks Atlas for the
 *    nearest chunks. The `preFilter` on userId runs *inside* $vectorSearch,
 *    so you only ever search your own saves.
 * 2. Several chunks can come from the same item, so we group them by itemId and
 *    keep each item's best chunk score.
 * 3. Load the real Items from Mongo and apply the normal filters
 *    (not deleted, not archived, type, tag, space). Mongo is the source of truth,
 *    so an item archived or moved a second ago is handled correctly.
 */
export async function semanticSearch({ userId, query, limit = 20, type, tag, spaceId }) {
  const userObjectId = new mongoose.Types.ObjectId(String(userId))

  // Fetch more chunks than we need: several may belong to one item, and some
  // items may get filtered out in step 3.
  const hasFilters = Boolean(type || tag || spaceId)
  const k = Math.min(limit * (hasFilters ? 8 : 4), 200)

  const results = await getVectorStore().similaritySearchWithScore(query, k, {
    preFilter: { userId: { $eq: userObjectId } },
  })

  // Group chunks into items, keeping the best score and the chunk that matched.
  const best = new Map()
  for (const [doc, score] of results) {
    if (score < SEMANTIC.minScore) continue
    const id = String(doc.metadata.itemId)
    const current = best.get(id)
    if (!current || score > current.score) {
      best.set(id, { score, matchedText: doc.pageContent })
    }
  }
  if (best.size === 0) return []

  const itemQuery = {
    _id: { $in: [...best.keys()].map(id => new mongoose.Types.ObjectId(id)) },
    userId: userObjectId,
    deletedAt: null,
    archived: false,
  }
  if (type) itemQuery.type = type
  if (tag) itemQuery.tags = tag
  if (spaceId) itemQuery.spaceId = spaceId

  const items = await Item.find(itemQuery).lean()

  const ranked = items
    .map(item => ({ ...item, score: best.get(String(item._id)).score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  // Handy while you're learning and tuning SEMANTIC_MIN_SCORE: see what scores look like.
  console.log(`[semantic] "${query}" -> ${ranked.length} items; top scores: ${ranked.slice(0, 5).map(r => r.score.toFixed(3)).join(', ')}`)

  return ranked
}
