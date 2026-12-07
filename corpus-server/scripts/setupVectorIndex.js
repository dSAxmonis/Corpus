/**
 * One-time setup: creates the Atlas Vector Search index that semantic search needs.
 *
 *   npm run search:setup
 *
 * Needs a MongoDB *Atlas* cluster (the free M0 tier works). A plain local MongoDB
 * doesn't support $vectorSearch.
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import { getChunksCollection, VECTOR_INDEX_DEFINITION } from '../services/semantic/vectorStore.js'
import { SEMANTIC } from '../services/semantic/config.js'

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set in .env')
  await mongoose.connect(process.env.MONGO_URI)
  console.log('[setup] connected to MongoDB')

  // The collection must exist before Atlas lets us index it.
  const db = mongoose.connection.db
  const existing = await db.listCollections({ name: SEMANTIC.collectionName }).toArray()
  if (existing.length === 0) {
    await db.createCollection(SEMANTIC.collectionName)
    console.log(`[setup] created collection "${SEMANTIC.collectionName}"`)
  }

  const collection = getChunksCollection()

  // A normal index too, so deleting an item's chunks stays fast.
  await collection.createIndex({ itemId: 1 })

  const indexes = await collection.listSearchIndexes(SEMANTIC.indexName).toArray()
  if (indexes.length > 0) {
    console.log(`[setup] updating existing search index "${SEMANTIC.indexName}"`)
    await collection.updateSearchIndex(SEMANTIC.indexName, VECTOR_INDEX_DEFINITION.definition)
  } else {
    console.log(`[setup] creating search index "${SEMANTIC.indexName}"`)
    await collection.createSearchIndex(VECTOR_INDEX_DEFINITION)
  }

  // Atlas builds the index in the background. Wait until it's queryable.
  process.stdout.write('[setup] waiting for Atlas to build the index')
  for (let i = 0; i < 60; i++) {
    const [idx] = await collection.listSearchIndexes(SEMANTIC.indexName).toArray()
    if (idx?.queryable) {
      console.log(`\n[setup] index is READY (status: ${idx.status})`)
      console.log('[setup] next step: npm run search:reindex')
      return
    }
    process.stdout.write('.')
    await new Promise(r => setTimeout(r, 5000))
  }
  console.log('\n[setup] index is still building. Check the Atlas UI (Atlas Search tab), then run: npm run search:reindex')
}

main()
  .catch(err => {
    console.error('\n[setup] failed:', err.message)
    if (/not supported|command not found|listSearchIndexes|createSearchIndexes/i.test(err.message)) {
      console.error('[setup] This usually means MONGO_URI points to a non-Atlas MongoDB. Vector search needs MongoDB Atlas.')
    }
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
