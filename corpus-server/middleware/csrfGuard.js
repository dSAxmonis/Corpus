/**
 * CSRF guard: defence in depth on top of SameSite=Lax cookies.
 *
 * For every state-changing request (anything but GET/HEAD/OPTIONS) we ask the
 * browser where the request came from and refuse it if that is not one of our
 * own origins. Browsers set these headers themselves and a web page cannot
 * forge them:
 *
 *   1. Origin          sent by all modern browsers on non-GET requests
 *   2. Sec-Fetch-Site  "cross-site" when another site started the request
 *   3. Referer         fallback for old browsers that omit Origin
 *
 * Requests with none of these headers are not from a browser (curl, server to
 * server, tests). They can't ride on a victim's cookies, so they are allowed;
 * auth still applies to them as usual.
 *
 * Chrome extension origins are always accepted here: a web page cannot send a
 * request with a chrome-extension:// Origin, and the Corpus extension
 * authenticates with an Authorization: Bearer header, which browsers never
 * attach automatically, so it is not a CSRF vector.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function originOf(url) {
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

export function csrfGuard({ isAllowedOrigin }) {
  const trusted = origin =>
    typeof origin === 'string' && (origin.startsWith('chrome-extension://') || isAllowedOrigin(origin))

  const reject = (res, reason) => {
    console.warn(`[csrf] blocked request: ${reason}`)
    return res.status(403).json({ error: 'Cross-site request blocked.' })
  }

  return function csrfGuardMiddleware(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next()

    const origin = req.get('origin')
    if (origin && origin !== 'null') {
      return trusted(origin) ? next() : reject(res, `origin ${origin}`)
    }
    // "Origin: null" comes from sandboxed iframes, data: URLs and some redirects
    if (origin === 'null') return reject(res, 'opaque origin')

    if (req.get('sec-fetch-site') === 'cross-site') return reject(res, 'sec-fetch-site cross-site')

    const referer = req.get('referer')
    if (referer) {
      const refOrigin = originOf(referer)
      return trusted(refOrigin) ? next() : reject(res, `referer ${refOrigin}`)
    }

    return next()
  }
}
