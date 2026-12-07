/**
 * Rebuild Deep Recall for every saved item:
 *   - links / notes / quotes / images → LangChain chunks, embedded, stored encrypted
 *   - PDFs → the header chunk (title + summary), and the encrypted keyword index
 *     of their page chunks is recomputed (local, no AI calls)
 *
 * Items are read through Mongoose, so they're decrypted in memory only; chunk
 * text is encrypted again with the owner's key before it's written.
 * Safe to re-run: each item's old chunks are replaced.
 *
 *   npm run search:reindex
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import Item from '../models/Item.js'
import ItemChunk from '../models/ItemChunk.js'
import { assertEncryptionConfigured, getUserCipher } from '../services/crypto.js'
import { chunkIndexHashes } from '../services/search/documentSearch.js'
import { runAsSystem } from '../services/audit.js'
import { indexItem } from '../services/semantic/indexer.js'
import { embeddingsConfigured } from '../services/semantic/embeddings.js'

async function run() {
  await assertEncryptionConfigured()
  if (!embeddingsConfigured()) throw new Error('GEMINI_API_KEY is not set')
  await mongoose.connect(process.env.MONGO_URI)

  let indexed = 0, chunks = 0, failed = 0, pages = 0
  await runAsSystem('Rebuilding your search index', async () => {
    const total = await Item.countDocuments({ deletedAt: null })
    let n = 0
    for await (const item of Item.find({ deletedAt: null }).cursor()) {
      n++
      try {
        const count = await indexItem(item)
        chunks += count
        indexed++
        console.log(`[${n}/${total}] ${item._id} -> ${count} chunk(s)`) // ids only, never titles
      } catch (err) {
        failed++
        console.error(`[${n}/${total}] ${item._id} FAILED: ${err.message}`)
      }
    }

    // Encrypted keyword index of PDF pages
    for await (const chunk of ItemChunk.find({ kind: { $ne: 'item' } }).cursor()) {
      const cipher = await getUserCipher(chunk.userId)
      await ItemChunk.updateOne({ _id: chunk._id }, { $set: { tokenIndex: chunkIndexHashes(cipher, chunk.text) } })
      pages++
    }
  })

  console.log(`\n[reindex] done: ${indexed} items indexed (${chunks} chunks), ${failed} failed; ${pages} PDF page chunk(s) re-keyed`)
  if (failed) process.exitCode = 1
}

run()
  .catch(err => {
    console.error('[reindex] failed:', err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
