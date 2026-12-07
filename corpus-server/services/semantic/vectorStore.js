import mongoose from 'mongoose'
import { MongoDBAtlasVectorSearch } from '@langchain/mongodb'
import ItemChunk from '../../models/ItemChunk.js'
import { getEmbeddings } from './embeddings.js'
import { SEMANTIC } from './config.js'

/**
 * VECTOR STORE = a database that can answer "which stored vectors are closest to this one?"
 *
 * Every chunk of every item is one document in the `itemchunks` collection:
 *   { userId, itemId, kind, ordinal, text: 'enc:v2:…', embedding: [768 numbers] }
 *
 * Why we don't let LangChain write the chunks:
 *   LangChain's addDocuments() stores pageContent exactly as given, i.e. in
 *   plain text. Your items are encrypted at rest, so we embed the *decrypted*
 *   text ourselves and save chunks through the ItemChunk model, whose
 *   encryption plugin turns `text` into ciphertext (see indexer.js).
 *
 * Reading is where LangChain helps: MongoDBAtlasVectorSearch builds the
 * $vectorSearch pipeline for us. It only ever sees ids, scores and ciphertext;
 * we then load the matching chunks through Mongoose, which decrypts them for
 * the owner and records the read in their access log.
 *
 * Two backends, picked by VECTOR_SEARCH_BACKEND:
 *   atlas — Atlas Vector Search through LangChain (needs `npm run search:setup`)
 *   app   — exact cosine similarity in Node over the user's own vectors
 *           (no index needed: local MongoDB, tests, self-hosting)
 *   auto  — (default) Atlas, switching to the app engine for good the first
 *           time Atlas says $vectorSearch isn't available
 * Both return scores on the same (1 + cos) / 2 scale.
 */

const MAX_APP_CANDIDATES = 20000
let atlasUnavailable = false

const backend = () => {
  const b = (process.env.VECTOR_SEARCH_BACKEND || 'auto').toLowerCase()
  if (b === 'atlas' || b === 'app') return b
  return atlasUnavailable ? 'app' : 'auto'
}

const isUnsupported = err =>
  /vectorSearch|requires additional configuration|Unrecognized pipeline stage|search index/i.test(err?.message || '')

export const vectorBackendInUse = () => (backend() === 'app' ? 'app' : 'atlas')

/** LangChain's vector store over our (encrypted) chunk collection. */
export function getVectorStore() {
  return new MongoDBAtlasVectorSearch(getEmbeddings(), {
    collection: ItemChunk.collection,
    indexName: SEMANTIC.indexName,
    textKey: SEMANTIC.textKey,
    embeddingKey: SEMANTIC.embeddingKey,
  })
}

/** Atlas path: LangChain runs $vectorSearch, pre-filtered to this user's chunks. */
async function atlasNearest({ userId, queryVector, k }) {
  const results = await getVectorStore().similaritySearchVectorWithScore(queryVector, k, {
    // preFilter runs *inside* $vectorSearch, so other users' vectors are never even compared
    preFilter: { userId: { $eq: userId } },
    // Bring back only the id: the text is ciphertext anyway, and we decrypt below
    postFilterPipeline: [{ $project: { _id: 1, score: 1 } }],
  })
  return results.map(([doc, score]) => ({ _id: doc.metadata._id, score }))
}

function cosineScore(q, qNorm, v) {
  let dot = 0
  let vNorm = 0
  for (let i = 0; i < q.length; i++) {
    dot += q[i] * v[i]
    vNorm += v[i] * v[i]
  }
  if (!vNorm || !qNorm) return 0
  return (1 + dot / (qNorm * Math.sqrt(vNorm))) / 2
}

/** App path: read this user's vectors (no text) and rank them in Node. */
async function appNearest({ userId, queryVector, k }) {
  const docs = await ItemChunk.collection
    .find({ userId, 'embedding.0': { $exists: true } }, { projection: { embedding: 1 } })
    .limit(MAX_APP_CANDIDATES)
    .toArray()
  const qNorm = Math.sqrt(queryVector.reduce((s, x) => s + x * x, 0))
  return docs
    .map(d => ({ _id: d._id, score: cosineScore(queryVector, qNorm, d.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}

/**
 * The k chunks of `userId` closest to `queryVector`, decrypted, best first:
 *   [{ _id, itemId, kind, text, pageStart, pageEnd, pageOffsets, score }]
 */
export async function nearestChunks({ userId, queryVector, k = 60 }) {
  const args = { userId: new mongoose.Types.ObjectId(String(userId)), queryVector, k }
  let hits
  const mode = backend()
  if (mode !== 'app') {
    try {
      hits = await atlasNearest(args)
    } catch (err) {
      if (mode === 'atlas' || !isUnsupported(err)) throw err
      atlasUnavailable = true
      console.warn('[semantic] Atlas $vectorSearch unavailable — using the in-app vector engine from now on')
    }
  }
  hits ??= await appNearest(args)
  if (!hits.length) return []

  // Hydrate through Mongoose so the encryption plugin decrypts (and logs access).
  // The userId match is a second guard: a chunk is only ever decrypted for its owner.
  const scoreById = new Map(hits.map(h => [String(h._id), h.score]))
  const chunks = await ItemChunk.aggregate([
    { $match: { _id: { $in: hits.map(h => h._id) }, userId: args.userId } },
    { $project: { userId: 1, itemId: 1, kind: 1, text: 1, pageStart: 1, pageEnd: 1, pageOffsets: 1 } },
  ])
  return chunks
    .map(c => ({ ...c, score: scoreById.get(String(c._id)) }))
    .sort((a, b) => b.score - a.score)
}

/**
 * The Atlas Vector Search index definition. `npm run search:setup` creates it
 * from code, so there's nothing to click in the Atlas UI.
 *
 *  - "vector" field: where the embeddings live, their size, and how to compare them.
 *  - "filter" fields: fields we're allowed to pre-filter on inside $vectorSearch.
 */
export const VECTOR_INDEX_DEFINITION = {
  name: SEMANTIC.indexName,
  type: 'vectorSearch',
  definition: {
    fields: [
      { type: 'vector', path: SEMANTIC.embeddingKey, numDimensions: SEMANTIC.dimensions, similarity: 'cosine' },
      { type: 'filter', path: 'userId' },
      { type: 'filter', path: 'itemId' },
      { type: 'filter', path: 'kind' },
    ],
  },
}
