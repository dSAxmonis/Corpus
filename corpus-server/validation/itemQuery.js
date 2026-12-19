import { z } from 'zod'

/**
 * Query-string schemas for listing and searching items.
 *
 * Express parses `?q[]=x` into an array and `?cursor[$gt]=` into an object, so
 * every query param must be checked to be a plain string before it reaches
 * string methods or a MongoDB filter.
 */

// `?type=` (empty) means "not set", same as leaving the param out
const optional = (schema, fallback) => z.preprocess(
  v => (v === '' ? undefined : v),
  fallback === undefined ? schema.optional() : schema.default(fallback),
)

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'must be a valid id')

export const listItemsQuerySchema = z.object({
  cursor: optional(objectId),
  type: optional(z.enum(['link', 'image', 'note', 'quote', 'pdf'])),
  tag: optional(z.string().trim().min(1).max(100)),
  spaceId: optional(objectId),
  sort: optional(z.enum(['newest', 'oldest']), 'newest'),
  // Out-of-range limits are clamped rather than rejected, as before
  limit: optional(z.coerce.number().int().min(1).transform(n => Math.min(n, 50))),
})

export const searchQuerySchema = listItemsQuerySchema.extend({
  q: optional(z.string().trim().max(500, 'search query is too long'), ''),
  mode: optional(z.enum(['text', 'vector', 'deep']), 'text'),
})

/** Parses `req.query`; on failure sends a 400 and returns null. */
export function parseQuery(schema, req, res) {
  const parsed = schema.safeParse(req.query)
  if (parsed.success) return parsed.data
  res.status(400).json({ error: 'Invalid query', details: parsed.error.flatten() })
  return null
}
