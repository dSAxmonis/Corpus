import { createContext, runWithContext } from '../services/requestContext.js'

export function requestContextMiddleware(req, res, next) {
  const incoming = req.get('x-request-id')
  const ctx = createContext({ ip: req.ip, userAgent: req.get('user-agent') })
  if (incoming && /^[\w-]{8,64}$/.test(incoming)) ctx.requestId = incoming
  res.setHeader('X-Request-Id', ctx.requestId)
  runWithContext(ctx, next)
}
