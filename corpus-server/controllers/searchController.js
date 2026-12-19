import Item from '../models/Item.js'
import { blindIndexFor } from '../services/crypto.js'
import { presentItem } from '../services/media.js'
import { searchDocumentsByKeyword } from '../services/search/documentSearch.js'
import { semanticSearch } from '../services/semantic/search.js'
import { searchQuerySchema, parseQuery } from '../validation/itemQuery.js'

// Max items scanned for in-app keyword search (content is encrypted at rest,
// so MongoDB can't run $text / $regex over it).
const KEYWORD_SCAN_LIMIT = 3000

// Same relative weights the old MongoDB text index used
const KEYWORD_FIELD_WEIGHTS = {
  title: 10, tags: 8, summary: 6, content: 4, contentType: 4, note: 3, url: 2,
}

/**
 * Keyword search over decrypted items. Scores every term against each field
 * (whole-word hits count double) and returns the best matches.
 */
export async function executeKeywordSearch({ baseQuery, q, limit, sortDirection, withScores = false }) {
  const terms = buildSearchQuery(q.toLowerCase())
  if (terms.length === 0) return []

  const candidates = await Item.find(baseQuery)
    .sort({ _id: -1 })
    .limit(KEYWORD_SCAN_LIMIT)

  const scored = []
  for (const item of candidates) {
    let score = 0
    for (const [field, weight] of Object.entries(KEYWORD_FIELD_WEIGHTS)) {
      const raw = item[field]
      const text = (Array.isArray(raw) ? raw.join(' ') : raw || '').toLowerCase()
      if (!text) continue
      for (const term of terms) {
        if (!text.includes(term)) continue
        score += weight * (hasWholeWord(text, term) ? 2 : 1)
      }
    }
    if (score > 0) scored.push({ item, score })
  }

  scored.sort((a, b) =>
    b.score - a.score || sortDirection * (a.item.createdAt - b.item.createdAt)
  )
  return withScores ? scored : scored.slice(0, limit).map(s => s.item)
}

const WORD_CHAR = /[\p{L}\p{N}]/u

function hasWholeWord(text, term) {
  for (let i = text.indexOf(term); i !== -1; i = text.indexOf(term, i + 1)) {
    const before = text[i - 1]
    const after = text[i + term.length]
    if ((!before || !WORD_CHAR.test(before)) && (!after || !WORD_CHAR.test(after))) return true
  }
  return false
}

/**
 * Escapes regex and splits query string into terms.
 */
export function buildSearchQuery(q) {
  if (!q) return []
  return q.trim().split(/\s+/).filter(Boolean)
}

/** Item-level filters shared by every search path. */
async function itemFilterFor(userId, { type, tag, spaceId }, baseQuery) {
  const filter = { ...baseQuery }
  if (type) filter.type = type
  if (tag) filter.tagIndex = await blindIndexFor(userId, tag, 'Item.tags')
  if (spaceId) filter.spaceId = spaceId
  return filter
}

/**
 * Unified Search Endpoint supporting both Fast Full-Text & Deep Semantic Vector Search.
 *
 * Query syntax:
 *   GET /api/items/search?q=search+terms&mode=vector (or text)
 */
export async function smartSearch(req, res) {
  // Rejects arrays/objects (`?q[]=x`, `?cursor[$gt]=`) with a 400 before any string or DB use
  const query = parseQuery(searchQuerySchema, req, res)
  if (!query) return
  const { q, mode, sort } = query
  const sortDirection = sort === 'oldest' ? 1 : -1

  const baseQuery = {
    userId: req.user.id,
    deletedAt: null,
    archived: false,
  }

  try {
    // ── EMPTY SEARCH ──
    if (!q) {
      const limit = query.limit ?? 20
      const filter = await itemFilterFor(req.user.id, query, baseQuery)
      if (query.cursor) {
        filter._id = sortDirection === -1 ? { $lt: query.cursor } : { $gt: query.cursor }
      }

      const items = await Item.find(filter).sort({ _id: sortDirection }).limit(limit + 1)
      const hasMore = items.length > limit
      const page = hasMore ? items.slice(0, limit) : items

      return res.json({
        items: page.map(presentItem),
        nextCursor: hasMore ? page[page.length - 1]._id : null,
      })
    }

    // ── NON-EMPTY SEARCH ──
    const limit = query.limit ?? 40

    // 1. Deep Recall: semantic search (LangChain retriever over encrypted chunks)
    let fallbackReason = null
    if (mode === 'vector' || mode === 'deep') {
      try {
        const hits = await semanticSearch({
          userId: req.user.id,
          query: q,
          itemFilter: await itemFilterFor(req.user.id, query, baseQuery),
          limit,
        })
        if (hits.length > 0) {
          const items = hits.map(h => ({ ...presentItem(h.item), score: h.score, ...(h.match && { match: h.match }) }))
          return res.json({ items, mode: 'vector' })
        }
        fallbackReason = 'no_semantic_matches'
      } catch (vectorErr) {
        // Say so instead of silently switching: the client shows "keyword matches"
        console.warn('[smartSearch] semantic search failed, using keyword search:', vectorErr.message)
        fallbackReason = 'semantic_search_error'
      }
    }

    // 2. Keyword search: item fields (in-app, decrypted) + every page of every
    //    document (encrypted inverted index), merged by score
    const keywordQuery = await itemFilterFor(req.user.id, query, baseQuery)
    const [itemHits, docHits] = await Promise.all([
      executeKeywordSearch({ baseQuery: keywordQuery, q, limit, sortDirection, withScores: true }),
      searchDocumentsByKeyword({ userId: req.user.id, q, itemFilter: keywordQuery }),
    ])

    const merged = new Map()
    for (const h of itemHits) merged.set(String(h.item._id), { item: h.item, score: h.score })
    for (const h of docHits) {
      const id = String(h.item._id)
      const prev = merged.get(id)
      merged.set(id, { item: h.item, score: (prev?.score || 0) + h.score, match: h.match })
    }
    const items = [...merged.values()]
      .sort((a, b) => b.score - a.score || sortDirection * (a.item.createdAt - b.item.createdAt))
      .slice(0, limit)
      .map(m => (m.match ? { ...presentItem(m.item), match: m.match } : presentItem(m.item)))

    return res.json({ items, mode: 'text', ...(fallbackReason && { fallbackReason }) })
  } catch (err) {
    console.error('[smartSearch]', err.message)
    return res.status(500).json({ error: 'Search failed', details: err.message })
  }
}
