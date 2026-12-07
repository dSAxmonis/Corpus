import mongoose from 'mongoose'
import { MongoDBAtlasVectorSearch } from '@langchain/mongodb'
import { getEmbeddings } from './embeddings.js'
import { SEMANTIC } from './config.js'

/**
 * VECTOR STORE = a database that can answer "which stored vectors are closest to this one?"
 *
 * We reuse the MongoDB Atlas database the app already has. Each chunk of each item
 * becomes one document in the `item_chunks` collection:
 *   { text, embedding: [768 numbers], itemId, userId, type, contentType, chunkIndex }
 *
 * LangChain's MongoDBAtlasVectorSearch handles the embed -> insert -> $vectorSearch plumbing.
 * It reuses mongoose's existing connection, so call it after connectDB().
 */
export function getChunksCollection() {
  const db = mongoose.connection.db
  if (!db) throw new Error('[semantic] MongoDB is not connected yet')
  return db.collection(SEMANTIC.collectionName)
}

export function getVectorStore() {
  return new MongoDBAtlasVectorSearch(getEmbeddings(), {
    collection: getChunksCollection(),
    indexName: SEMANTIC.indexName,
    textKey: SEMANTIC.textKey,
    embeddingKey: SEMANTIC.embeddingKey,
  })
}

/**
 * The Atlas Vector Search index definition. The old code needed this to be
 * created by hand in the Atlas UI, and that was the main reason it never worked.
 * Now `npm run search:setup` creates it from code.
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
      { type: 'filter', path: 'type' },
    ],
  },
}
