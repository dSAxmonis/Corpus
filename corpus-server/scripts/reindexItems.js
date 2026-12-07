/**
 * Embeds every existing item into the vector store. Run it after search:setup,
 * and again any time you change the chunking or embedding settings in
 * services/semantic/config.js.
 *
 *   npm run search:reindex
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import Item from '../models/Item.js'
import { indexItem } from '../services/semantic/indexer.js'
import { getChunksCollection } from '../services/semantic/vectorStore.js'

const DELAY_MS = 300 // be gentle with Gemini's free-tier rate limits

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set in .env')
  await mongoose.connect(process.env.MONGO_URI)
  console.log('[reindex] connected to MongoDB')

  // Start clean, so chunks from items deleted long ago don't linger.
  const { deletedCount } = await getChunksCollection().deleteMany({})
  console.log(`[reindex] cleared ${deletedCount} old chunks`)

  const items = await Item.find({ deletedAt: null }).lean()
  console.log(`[reindex] ${items.length} items to index`)

  let ok = 0, failed = 0, chunks = 0
  for (const [i, item] of items.entries()) {
    try {
      const n = await indexItem(item)
      chunks += n
      ok++
      console.log(`[${i + 1}/${items.length}] ${item.title || item.type} -> ${n} chunk(s)`)
    } catch (err) {
      failed++
      console.error(`[${i + 1}/${items.length}] FAILED ${item._id}: ${err.message}`)
    }
    await new Promise(r => setTimeout(r, DELAY_MS))
  }

  console.log(`\n[reindex] done: ${ok} items indexed (${chunks} chunks), ${failed} failed`)
  if (failed) console.log('[reindex] re-run the script to retry the failed ones')
}

main()
  .catch(err => {
    console.error('[reindex] failed:', err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
