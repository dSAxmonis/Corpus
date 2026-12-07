import mongoose from 'mongoose'
import encryptedFieldsPlugin from './plugins/encryptedFields.js'

/**
 * A slice of an item's text, so every part of it is searchable (not just the
 * first few KB). Two kinds share this collection and one vector index:
 *
 *   kind 'page' — ~1,200 characters of a PDF, with page numbers
 *                 (ordinal 0, 1, 2… — see services/pdf/chunker.js)
 *   kind 'item' — a LangChain chunk of a saved link / note / quote / image,
 *                 or the title + summary header of a PDF
 *                 (ordinal -1, -2, … — see services/semantic/indexer.js)
 *
 *   text       — encrypted with the owner's key (never stored in plain text)
 *   tokenIndex — per-user HMACs of the words in `text`: an encrypted inverted
 *                index that MongoDB can match without seeing any word
 *   embedding  — 768-dim vector for semantic search (only if AI is allowed)
 */
const itemChunkSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    ordinal: { type: Number, required: true },
    kind: { type: String, enum: ['page', 'item'], default: 'page' },
    pageStart: Number,
    pageEnd: Number,
    pageOffsets: [Number], // where each later page starts inside `text` → exact page of a match
    text: { type: String, required: true },
    tokenIndex: { type: [String], select: false },
    embedding: { type: [Number], select: false },
  },
  { timestamps: true }
)

itemChunkSchema.index({ itemId: 1, ordinal: 1 }, { unique: true })
itemChunkSchema.index({ userId: 1, tokenIndex: 1 })
itemChunkSchema.index({ itemId: 1, kind: 1 })

itemChunkSchema.plugin(encryptedFieldsPlugin, { model: 'ItemChunk', fields: ['text'] })

export default mongoose.model('ItemChunk', itemChunkSchema)
