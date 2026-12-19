import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { setupEnv, startServer } from './helpers.js'

// No database needed: the guard runs before any route touches Mongo, and
// POST /auth/logout without cookies succeeds without a DB lookup.
setupEnv('corpus_test_csrf', { CLIENT_URL: 'https://app.corpus.test', EXTENSION_IDS: '' })

describe('CSRF guard', () => {
  let srv, c
  before(async () => {
    srv = await startServer()
    c = srv.client()
  })
  after(async () => {
    await srv.close()
    await (await import('../services/redis.js')).closeRedis()
  })

  test('blocks a POST from a foreign Origin', async () => {
    const r = await c.post('/auth/logout', {}, { origin: 'https://evil.example' })
    assert.equal(r.status, 403)
    assert.equal(r.body.error, 'Cross-site request blocked.')
  })

  test('blocks PATCH and DELETE from a foreign Origin before auth runs', async () => {
    assert.equal((await c.patch('/items/abc', {}, { origin: 'https://evil.example' })).status, 403)
    assert.equal((await c.del('/account', undefined, { origin: 'https://evil.example' })).status, 403)
  })

  test('blocks a multipart form upload from another site', async () => {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }), 'x.png')
    const res = await fetch(`${srv.base}/upload`, { method: 'POST', body: form, headers: { origin: 'https://evil.example' } })
    assert.equal(res.status, 403)
  })

  test('blocks Origin: null (sandboxed iframe)', async () => {
    assert.equal((await c.post('/auth/logout', {}, { origin: 'null' })).status, 403)
  })

  test('blocks Sec-Fetch-Site: cross-site when Origin is missing', async () => {
    assert.equal((await c.post('/auth/logout', {}, { 'sec-fetch-site': 'cross-site' })).status, 403)
  })

  test('falls back to Referer when Origin is missing', async () => {
    assert.equal((await c.post('/auth/logout', {}, { referer: 'https://evil.example/page' })).status, 403)
    assert.equal((await c.post('/auth/logout', {}, { referer: 'https://app.corpus.test/dashboard' })).status, 200)
    assert.equal((await c.post('/auth/logout', {}, { referer: 'not a url' })).status, 403)
  })

  test('allows the app\'s own origins', async () => {
    assert.equal((await c.post('/auth/logout', {}, { origin: 'https://app.corpus.test' })).status, 200)
    assert.equal((await c.post('/auth/logout', {}, { origin: 'https://corpus-kappa-one.vercel.app' })).status, 200)
    assert.equal((await c.post('/auth/logout', {}, { origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin' })).status, 200)
  })

  test('allows the Chrome extension (Bearer auth, not cookie based)', async () => {
    assert.equal((await c.post('/auth/logout', {}, { origin: 'chrome-extension://abcdefghijklmnop' })).status, 200)
  })

  test('allows non-browser clients with no origin headers', async () => {
    assert.equal((await c.post('/auth/logout', {})).status, 200)
  })

  test('never blocks safe methods', async () => {
    const r = await c.get('/health', { origin: 'https://evil.example' })
    assert.notEqual(r.status, 403)
  })

  test('auth cookies are SameSite=Lax and httpOnly', async () => {
    const res = await fetch(`${srv.base}/auth/logout`, { method: 'POST' })
    const cookies = res.headers.getSetCookie()
    assert.equal(cookies.length, 2)
    for (const ck of cookies) {
      assert.match(ck, /SameSite=Lax/i)
      assert.match(ck, /HttpOnly/i)
      assert.doesNotMatch(ck, /SameSite=None/i)
    }
  })
})
