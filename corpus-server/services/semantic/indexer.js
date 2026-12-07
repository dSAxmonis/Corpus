import mongoose from 'mongoose'
import { Document } from '@langchain/core/documents'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import Item from '../../models/Item.js'
import ItemChunk from '../../models/ItemChunk.js'
import { aiAllowed } from '../ai/router.js'
import { getEmbeddings, embeddingsConfigured } from './embeddings.js'
import { SEMANTIC } from './config.js'

/**
 * TEXT SPLITTER = cut long text into smaller, overlapping chunks.
 *
 * Why? One vector for a whole 10-page article blurs everything together, and the
 * old code also cut it off at 8,000 characters. Smaller chunks each get their
 * own vector, so a search can match the one paragraph that's actually relevant.
 *
 * "Recursive" means it first tries to split on paragraphs ("\n\n"), then on lines,
 * then on sentences and words, so chunks break at natural boundaries.
 */
const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: SEMANTIC.chunkSize,
  chunkOverlap: SEMANTIC.chunkOverlap,
})

/**
 * A short header that goes at the top of every chunk. Without it, chunk 7 of an
 * article has no idea what article it came from. With it, every chunk carries the
 * title, tags and summary, so its meaning is clear on its own.
 */
function buildHeader(item) {
  const lines = []
  if (item.title?.trim()) lines.push(`Title: ${item.title.trim()}`)
  if (item.contentType?.trim()) lines.push(`Type: ${item.contentType.trim()}`)
  const tags = (item.tags || []).filter(t => typeof t === 'string' && t.trim())
  if (tags.length) lines.push(`Tags: ${tags.join(', ')}`)
  if (item.tldr?.trim()) lines.push(`TL;DR: ${item.tldr.trim()}`)
  if (item.summary?.trim()) lines.push(`Summary: ${item.summary.trim()}`)
  return lines.join('\n')
}

/**
 * The long text that's worth splitting: your own note plus the item's content.
 * PDFs are the exception: their pages are already chunked (with page numbers)
 * by the PDF job, so here they only get the header chunk.
 */
function buildBody(item) {
  const parts = []
  if (item.note?.trim()) parts.push(`Note: ${item.note.trim()}`)
  if (item.type !== 'pdf' && item.content?.trim()) parts.push(item.content.trim())
  return parts.join('\n\n').slice(0, SEMANTIC.maxItemChars)
}

/**
 * DOCUMENT = LangChain's standard unit of data: { pageContent, metadata }.
 * pageContent gets embedded. metadata says which item and user a chunk belongs to.
 *
 * `item` must be the DECRYPTED item (what Mongoose gives you after a find).
 */
export async function itemToDocuments(item) {
  const header = buildHeader(item)
  const body = buildBody(item)
  const metadata = {
    itemId: new mongoose.Types.ObjectId(String(item._id)),
    userId: new mongoose.Types.ObjectId(String(item.userId)),
  }

  // Short items (most notes, quotes, images) become a single chunk.
  if (!body) {
    const text = header || (item.url ? `URL: ${item.url}` : '')
    return text ? [new Document({ pageContent: text, metadata: { ...metadata, chunkIndex: 0 } })] : []
  }

  const chunks = await splitter.splitText(body)
  return chunks.map((chunk, i) => new Document({
    pageContent: header ? `${header}\n\n${chunk}` : chunk,
    metadata: { ...metadata, chunkIndex: i },
  }))
}

/**
 * Has the user switched AI off for this item (or deleted it for good) since
 * we started? Read straight from the DB — the item object we were handed may be
 * minutes old, because embedding runs in the background.
 */
export async function aiStillAllowed(itemId) {
  const fresh = await Item.collection.findOne(
    { _id: new mongoose.Types.ObjectId(String(itemId)) },
    { projection: { aiOptOut: 1 } }
  )
  return Boolean(fresh) && !fresh.aiOptOut
}

/** Delete an item's semantic chunks (its PDF page chunks are left alone). */
export async function removeItemFromIndex(itemId) {
  await ItemChunk.deleteMany({ itemId, kind: 'item' })
}

/**
 * Embed an item and store its chunks — encrypted. Call this whenever an item
 * is saved or its text changes.
 *
 *   1. Document + splitter on the decrypted text   (LangChain)
 *   2. embedDocuments() → one vector per chunk       (LangChain + Gemini)
 *   3. ItemChunk.create() → the encryption plugin turns `text` into
 *      enc:v2:… with the owner's key before it reaches MongoDB
 *
 * Respects the AI routing policy: if the user opted this item out of AI (or
 * Gemini isn't approved for it), its chunks are removed and nothing is sent.
 */
export async function indexItem(item) {
  await removeItemFromIndex(item._id)
  if (!aiAllowed(item, 'gemini') || !embeddingsConfigured()) return 0

  const docs = await itemToDocuments(item)
  if (docs.length === 0) return 0

  const vectors = await getEmbeddings().embedDocuments(docs.map(d => d.pageContent))

  // The user may have switched "AI processing" off while Gemini was working
  if (!(await aiStillAllowed(item._id))) return 0
  await ItemChunk.create(docs.map((doc, i) => ({
    userId: doc.metadata.userId,
    itemId: doc.metadata.itemId,
    kind: 'item',
    ordinal: -(i + 1), // negative, so they never collide with PDF page chunks (0, 1, 2…)
    text: doc.pageContent, // plain here, encrypted by the model plugin on save
    embedding: vectors[i],
  })))
  // ...or in the moment between that check and the write: then undo it
  if (!(await aiStillAllowed(item._id))) {
    await removeItemFromIndex(item._id)
    return 0
  }
  return docs.length
}

/** Embed many texts at once (PDF pages). Returns one vector per text. */
export async function embedTexts(texts) {
  return getEmbeddings().embedDocuments(texts)
}

/**
 * Same as indexItem, but never throws. Logs instead, because indexing runs in the
 * background after the HTTP response and must not crash the server.
 * (Logs ids only — never item text.)
 */
export function indexItemInBackground(item) {
  return indexItem(item)
    .then(n => console.log(`[semantic] indexed item ${item._id} (${n} chunk${n === 1 ? '' : 's'})`))
    .catch(err => console.error(`[semantic] failed to index item ${item._id}:`, err.message))
}
