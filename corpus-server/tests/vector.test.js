import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { setupEnv, connectFresh, skipNoDb } from './helpers.js'

setupEnv('corpus_test_vector', { VECTOR_SEARCH_BACKEND: 'app' })

/**
 * Fake embeddings: each known word is one axis of a 768-dim space, and a text's
 * vector is the sum of its words' axes. Similar words → similar vectors, so the
 * expected ranking is exact and the tests run offline.
 */
const VOCAB = ['headphones', 'audio', 'wireless', 'interview', 'resume', 'cooking', 'pasta']
const axis = (i, w = 1) => Array.from({ length: 768 }, (_, j) => (j === i ? w : 0))
const embed = text => {
  const v = new Array(768).fill(0)
  const lower = String(text).toLowerCase()
  VOCAB.forEach((w, i) => { if (lower.includes(w)) v[i] += 1 })
  v[767] += 0.01 // never an all-zero vector
  return v
}
const fakeEmbeddings = {
  embedDocuments: async texts => texts.map(embed),
  embedQuery: async text => embed(text),
}

describe('semantic search over encrypted chunks', { skip: skipNoDb }, () => {
  let mongoose, Item, ItemChunk, indexItem, semanticSearch, nearestChunks, alice, bob
  const items = {}

  before(async () => {
    mongoose = await connectFresh()
    ;(await import('../services/semantic/embeddings.js')).setEmbeddingsForTests(fakeEmbeddings)
    Item = (await import('../models/Item.js')).default
    ItemChunk = (await import('../models/ItemChunk.js')).default
    ;({ indexItem } = await import('../services/semantic/indexer.js'))
    ;({ semanticSearch } = await import('../services/semantic/search.js'))
    ;({ nearestChunks } = await import('../services/semantic/vectorStore.js'))
    alice = new mongoose.Types.ObjectId()
    bob = new mongoose.Types.ObjectId()

    const mk = async (key, userId, fields) => {
      const item = await Item.create({ userId, type: 'note', ...fields })
      items[key] = item
      await indexItem(item)
    }
    await mk('headphones', alice, { title: 'Wireless headphones review', content: 'Great audio, wireless, comfy headphones.' })
    await mk('interview', alice, { title: 'How to answer interview questions', content: 'Prepare your resume and interview stories.' })
    await mk('long', alice, { title: 'Cooking notes', content: ('Boil water and cook pasta. '.repeat(120)).trim() })
    await mk('deleted', alice, { title: 'Old headphones', content: 'headphones audio', deletedAt: new Date() })
    await mk('optedOut', alice, { title: 'Secret headphones note', content: 'headphones', aiOptOut: true })
    await mk('bob', bob, { title: 'Bob headphones', content: 'headphones audio wireless' })
  })
  after(async () => {
    ;(await import('../services/semantic/embeddings.js')).setEmbeddingsForTests(null)
    await mongoose.disconnect()
  })

  test('chunk text and item fields are stored encrypted, never in plain text', async () => {
    const rawChunks = await mongoose.connection.db.collection('itemchunks').find({}).toArray()
    assert.ok(rawChunks.length > 0)
    for (const c of rawChunks) {
      assert.ok(c.text.startsWith('enc:v2:'), 'chunk text is ciphertext')
      assert.equal(c.embedding.length, 768, 'vector stored for Atlas')
    }
    const rawJson = JSON.stringify(rawChunks)
    for (const word of ['headphones', 'Wireless', 'interview', 'pasta', 'Title:']) {
      assert.ok(!rawJson.includes(word), `"${word}" must not appear in raw itemchunks`)
    }
    const rawItems = await mongoose.connection.db.collection('items').find({}).toArray()
    for (const it of rawItems) {
      assert.ok(it.title.startsWith('enc:v2:'), 'item title is ciphertext')
      assert.ok(it.content.startsWith('enc:v2:'), 'item content is ciphertext')
    }
  })

  test('long text is split into several chunks (LangChain splitter)', async () => {
    const n = await ItemChunk.countDocuments({ itemId: items.long._id, kind: 'item' })
    assert.ok(n > 1, `expected several chunks, got ${n}`)
  })

  test('opted-out items are never embedded', async () => {
    assert.equal(await ItemChunk.countDocuments({ itemId: items.optedOut._id }), 0)
  })

  test('nearest chunks are ranked by cosine, decrypted, and only the owner\'s', async () => {
    const hits = await nearestChunks({ userId: alice, queryVector: axis(0, 3), k: 50 })
    assert.ok(hits.length > 0)
    assert.ok(hits.every(h => String(h.userId) === String(alice)), 'isolation')
    assert.ok(hits.every(h => !String(h.text).startsWith('enc:')), 'decrypted for the owner')
    for (let i = 1; i < hits.length; i++) assert.ok(hits[i - 1].score >= hits[i].score, 'sorted')
  })

  test('finds the right item by meaning for its owner', async () => {
    const filter = { userId: alice, deletedAt: null, archived: false }
    const r = await semanticSearch({ userId: alice, query: 'audio headphones', itemFilter: filter })
    assert.equal(String(r[0].item._id), String(items.headphones._id))
    assert.equal(r[0].item.title, 'Wireless headphones review', 'returned decrypted')
    assert.ok(!r.some(h => String(h.item._id) === String(items.deleted._id)), 'deleted items filtered out')

    const r2 = await semanticSearch({ userId: alice, query: 'resume for my interview', itemFilter: filter })
    assert.equal(String(r2[0].item._id), String(items.interview._id))
  })

  test('another user never gets someone else\'s items', async () => {
    const r = await semanticSearch({ userId: bob, query: 'interview resume', itemFilter: { userId: bob, deletedAt: null, archived: false } })
    assert.ok(!r.some(h => String(h.item.userId) === String(alice)))
    const stranger = new mongoose.Types.ObjectId()
    const none = await semanticSearch({ userId: stranger, query: 'headphones', itemFilter: { userId: stranger, deletedAt: null, archived: false } })
    assert.equal(none.length, 0)
  })

  test('switching AI off while embedding is in progress stores nothing', async () => {
    const item = await Item.create({ userId: alice, type: 'note', title: 'Race headphones', content: 'headphones audio' })
    const { setEmbeddingsForTests } = await import('../services/semantic/embeddings.js')
    // The user flips "AI processing" off while Gemini is still working
    setEmbeddingsForTests({
      ...fakeEmbeddings,
      embedDocuments: async texts => {
        await Item.updateOne({ _id: item._id }, { aiOptOut: true })
        return texts.map(embed)
      },
    })
    try {
      assert.equal(await indexItem(item), 0)
      assert.equal(await ItemChunk.countDocuments({ itemId: item._id }), 0)
    } finally {
      setEmbeddingsForTests(fakeEmbeddings)
    }
  })

  test('re-indexing replaces old chunks instead of piling up', async () => {
    const before = await ItemChunk.countDocuments({ itemId: items.headphones._id })
    await indexItem(items.headphones)
    assert.equal(await ItemChunk.countDocuments({ itemId: items.headphones._id }), before)
  })
})
