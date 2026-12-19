/**
 * Shared options for the auth cookies (accessToken, refreshToken).
 *
 * SameSite=Lax: the browser only attaches these cookies to requests that start
 * on our own site (plus top-level GET navigations, e.g. clicking a link to the
 * app). A page on another site can no longer make the browser send a logged-in
 * POST/PATCH/DELETE to the API, which is what CSRF relies on.
 *
 * Lax (not None) works in production because the client calls the API
 * same-origin through the Vercel /api rewrite (see corpus-client/vercel.json),
 * so the cookies are first-party. Lax (not Strict) so that following a link to
 * the app from email or chat still arrives signed in.
 */
const isProd = process.env.NODE_ENV === 'production'

export const authCookieOptions = Object.freeze({
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
})
