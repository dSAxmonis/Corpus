import mongoose from 'mongoose'
import { Document } from '@langchain/core/documents'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { getVectorStore, getChunksCollection } from './vectorStore.js'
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
  if (item.summary?.trim()) lines.push(`Summary: ${item.summary.trim()}`)
  return lines.join('\n')
}

/** The long text that's worth splitting: your own note plus the item's content. */
function buildBody(item) {
  const parts = []
  if (item.note?.trim()) parts.push(`Note: ${item.note.trim()}`)
  if (item.content?.trim()) parts.push(item.content.trim())
  return parts.join('\n\n').slice(0, SEMANTIC.maxItemChars)
}

/**
 * DOCUMENT = LangChain's standard unit of data: { pageContent, metadata }.
 * pageContent gets embedded. metadata is stored next to the vector, and we use it
 * to know which item a chunk belongs to and to filter by user.
 */
export async function itemToDocuments(item) {
  const header = buildHeader(item)
  const body = buildBody(item)

  const metadata = {
    itemId: new mongoose.Types.ObjectId(String(item._id)),
    userId: new mongoose.Types.ObjectId(String(item.userId)),
    type: item.type,
    contentType: item.contentType || '',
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
 * Remove an item's old chunks, then embed and store the new ones.
 * Call this whenever an item is saved or its text changes.
 */
export async function indexItem(item) {
  const docs = await itemToDocuments(item)
  await removeItemFromIndex(item._id)
  if (docs.length === 0) return 0

  // addDocuments = embed each Document's pageContent, then insert it into Mongo.
  await getVectorStore().addDocuments(docs)
  return docs.length
}

export async function removeItemFromIndex(itemId) {
  await getChunksCollection().deleteMany({ itemId: new mongoose.Types.ObjectId(String(itemId)) })
}

/**
 * Same as indexItem, but never throws. Logs instead, because indexing runs in the
 * background after the HTTP response and must not crash the server.
 */
export function indexItemInBackground(item) {
  indexItem(item)
    .then(n => console.log(`[semantic] indexed item ${item._id} (${n} chunk${n === 1 ? '' : 's'})`))
    .catch(err => console.error(`[semantic] failed to index item ${item._id}:`, err.message))
}
