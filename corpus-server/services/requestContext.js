import { AsyncLocalStorage } from 'async_hooks'
import { randomUUID } from 'crypto'

/**
 * Per-request context carried through every await via AsyncLocalStorage:
 * request id, IP and user agent. Security events (sign-ins etc.) read it
 * when they're recorded.
 */
const als = new AsyncLocalStorage()

export const getContext = () => als.getStore()

export function createContext(fields = {}) {
  return {
    requestId: randomUUID(),
    ip: undefined,
    userAgent: undefined,
    ...fields,
  }
}

export const runWithContext = (ctx, fn) => als.run(ctx, fn)
