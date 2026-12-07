/**
 * Create the Atlas Vector Search index used by Deep Recall, from code.
 * Requires MongoDB Atlas (a plain mongod has no $vectorSearch — the app then
 * uses its in-app vector engine automatically).
 *
 *   npm run search:setup                 # create the index and wait until it's READY
 *   npm run search:setup -- --drop-legacy
 *       also removes data left by older versions of semantic search:
 *       - the `item_chunks` collection (it held chunk text in PLAIN TEXT)
 *       - the `embedding` field on items and the old `vector_index` on items
 *
 * Next step: npm run search:reindex
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import { SEMANTIC } from '../services/semantic/config.js'
import { VECTOR_INDEX_DEFINITION } from '../services/semantic/vectorStore.js'

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function dropLegacy(db) {
  const names = (await db.listCollections().toArray()).map(c => c.name)
  if (names.includes('item_chunks')) {
    await db.collection('item_chunks').drop()
    console.log('[setup] dropped legacy collection "item_chunks" (plain-text chunks)')
  }
  const { modifiedCount } = await db.collection('items').updateMany({ embedding: { $exists: true } }, { $unset: { embedding: 1 } })
  console.log(`[setup] removed the old per-item embedding from ${modifiedCount} item(s)`)
  const old = await db.collection('items').listSearchIndexes('vector_index').toArray().catch(() => [])
  if (old.length) {
    await db.collection('items').dropSearchIndex('vector_index')
    console.log('[setup] dropped the old "vector_index" on items')
  }
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI)
  const db = mongoose.connection.db
  console.log(`[setup] connected to MongoDB (database "${db.databaseName}")`)

  if (process.argv.includes('--drop-legacy')) await dropLegacy(db)

  // The collection must exist before Atlas lets you put a search index on it
  const names = (await db.listCollections().toArray()).map(c => c.name)
  if (!names.includes(SEMANTIC.collectionName)) {
    await db.createCollection(SEMANTIC.collectionName)
    console.log(`[setup] created collection "${SEMANTIC.collectionName}"`)
  }

  const col = db.collection(SEMANTIC.collectionName)
  const existing = await col.listSearchIndexes(SEMANTIC.indexName).toArray()
  if (existing.length) {
    console.log(`[setup] index "${SEMANTIC.indexName}" already exists — updating its definition`)
    await col.updateSearchIndex(SEMANTIC.indexName, VECTOR_INDEX_DEFINITION.definition)
  } else {
    console.log(`[setup] creating search index "${SEMANTIC.indexName}"`)
    await col.createSearchIndex(VECTOR_INDEX_DEFINITION)
  }

  process.stdout.write('[setup] waiting for Atlas to build the index')
  for (let i = 0; i < 60; i++) {
    const [idx] = await col.listSearchIndexes(SEMANTIC.indexName).toArray()
    if (idx?.queryable) {
      console.log(`\n[setup] index is READY (status: ${idx.status})`)
      console.log('[setup] next step: npm run search:reindex')
      return
    }
    process.stdout.write('.')
    await sleep(5000)
  }
  console.log('\n[setup] still building — check Atlas → Search, then run npm run search:reindex')
}

run()
  .catch(err => {
    console.error('\n[setup] failed:', err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
