import AuditLog from '../models/AuditLog.js'
import { createContext, runWithContext, getContext } from './requestContext.js'

/**
 * Security events only: sign-ins, failed sign-ins, lockouts, password and
 * session changes, exports, token theft. Users see them as their sign-in
 * history. Reads of saved content are not logged.
 */
export async function auditEvent(userId, type, purpose, req) {
  const ctx = getContext()
  try {
    await AuditLog.create({
      userId,
      actor: 'user',
      type,
      action: type,
      purpose,
      requestId: ctx?.requestId,
      ip: req?.ip ?? ctx?.ip,
      userAgent: req?.get?.('user-agent') ?? ctx?.userAgent,
    })
  } catch (err) {
    console.error('[audit] failed to write event:', err.message)
  }
}

/** Run background work (AI tagging, PDF processing, purge) as the `system` actor. */
export async function runAsSystem(purpose, fn) {
  const ctx = createContext({ actor: 'system', action: `system:${purpose}`, purpose })
  return runWithContext(ctx, fn)
}
