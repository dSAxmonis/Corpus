import mongoose from 'mongoose'
import { getEnv } from '../config/env.js'

/**
 * Security events for one account (sign-ins, failed sign-ins, lockouts,
 * sign-outs, password changes, token theft). The user sees them as their
 * sign-in history. Metadata only — never content. Expires automatically.
 */
const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actor: { type: String, enum: ['user', 'system'], required: true },
  type: { type: String, required: true }, // e.g. 'auth.login'
  action: { type: String, required: true },
  purpose: { type: String, default: '' }, // human-readable, e.g. "Signed in with password"
  requestId: String,
  ip: String,
  userAgent: String,
  createdAt: { type: Date, default: Date.now },
})

auditLogSchema.index({ userId: 1, createdAt: -1 })
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: getEnv().AUDIT_RETENTION_DAYS * 86400 })

export default mongoose.model('AuditLog', auditLogSchema)
