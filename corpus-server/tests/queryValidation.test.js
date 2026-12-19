import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { setupEnv, connectFresh, startServer, skipNoDb, teardown } from './helpers.js'

setupEnv('corpus_test_query_validation')

describe('query schemas (no DB)', () => {
  let searchQuerySchema, listItemsQuerySchema
  before(async () => {
    ;({ searchQuerySchema, listItemsQuerySchema } = await import('../validation/itemQuery.js'))
  })

  test('search: trims q and fills defaults', () => {
    const r = searchQuerySchema.parse({ q: '  hello world  ' })
    assert.equal(r.q, 'hello world')
    assert.equal(r.mode, 'text')
    assert.equal(r.sort, 'newest')
  })

  test('search: rejects q as an array or object, and overly long q', () => {
    assert.equal(searchQuerySchema.safeParse({ q: ['hello'] }).success, false)
    assert.equal(searchQuerySchema.safeParse({ q: { $ne: '' } }).success, false)
    assert.equal(searchQuerySchema.safeParse({ q: 'x'.repeat(501) }).success, false)
  })

  test('rejects operator objects in Mongo-bound params', () => {
    assert.equal(listItemsQuerySchema.safeParse({ cursor: { $gt: '' } }).success, false)
    assert.equal(listItemsQuerySchema.safeParse({ spaceId: { $ne: null } }).success, false)
    assert.equal(listItemsQuerySchema.safeParse({ cursor: 'not-an-id' }).success, false)
  })

  test('limit is coerced and clamped; empty params count as unset', () => {
    assert.equal(listItemsQuerySchema.parse({ limit: '500' }).limit, 50)
    assert.equal(listItemsQuerySchema.parse({ type: '', limit: '' }).type, undefined)
  })
})

describe('async route errors do not crash the process (no DB)', () => {
  test('a rejected async handler becomes a 500 response', async () => {
    await import('../app.js') // loads express-async-errors, which patches every Router
    const express = (await import('express')).default
    const app = express()
    app.get('/boom', async () => { throw new TypeError('boom') })
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => res.status(500).json({ error: 'Internal server error' }))

    let unhandled = null
    const onUnhandled = e => { unhandled = e }
    process.on('unhandledRejection', onUnhandled)
    const server = app.listen(0)
    try {
      await new Promise(r => server.once('listening', r))
      const res = await fetch(`http://127.0.0.1:${server.address().port}/boom`)
      assert.equal(res.status, 500)
      await new Promise(r => setImmediate(r))
      assert.equal(unhandled, null, 'no unhandled promise rejection')
    } finally {
      process.off('unhandledRejection', onUnhandled)
      server.close()
    }
  })
})

describe('GET /items/search and /items with bad query params', { skip: skipNoDb }, () => {
  let mongoose, srv, alice

  before(async () => {
    mongoose = await connectFresh()
    const User = (await import('../models/User.js')).default
    const bcrypt = (await import('bcryptjs')).default
    await (await import('../models/Item.js')).default.init()
    srv = await startServer()
    const passwordHash = await bcrypt.hash('correct horse battery', 4)
    await User.create({ email: 'alice@test.dev', name: 'Alice', passwordHash, credits: 50 })
    alice = srv.client()
    assert.equal((await alice.post('/auth/login', { email: 'alice@test.dev', password: 'correct horse battery' })).status, 200)
    assert.equal((await alice.post('/items', { type: 'note', title: 'Hello', content: 'hello from the search test' })).status, 201)
  })
  after(async () => {
    await srv.close()
    await teardown(mongoose)
  })

  test('q[]=hello returns 400 and the server stays up', async () => {
    const r = await alice.get('/items/search?q[]=hello')
    assert.equal(r.status, 400)
    assert.equal(r.body.error, 'Invalid query')
    assert.equal((await alice.get('/items/search?q[a]=hello')).status, 400)

    // Same process still serves requests
    const ok = await alice.get('/items/search?q=hello')
    assert.equal(ok.status, 200)
    assert.equal(ok.body.items.length, 1)
  })

  test('operator objects in cursor/spaceId are rejected, not passed to MongoDB', async () => {
    assert.equal((await alice.get('/items/search?cursor[$gt]=')).status, 400)
    assert.equal((await alice.get('/items?cursor[$gt]=')).status, 400)
    assert.equal((await alice.get('/items?spaceId[$ne]=x')).status, 400)
    assert.equal((await alice.get('/items/search?mode=bogus&q=x')).status, 400)
  })

  test('valid searches and listings still work', async () => {
    const r = await alice.get('/items/search?q=' + encodeURIComponent('  hello  ') + '&sort=oldest&type=note&limit=5')
    assert.equal(r.status, 200)
    assert.equal(r.body.items.length, 1)
    assert.equal((await alice.get('/items/search?q=')).body.items.length, 1, 'empty q lists items')
    assert.equal((await alice.get('/items?type=&limit=10')).status, 200)
  })
})
