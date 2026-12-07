import passport from 'passport'
import { Strategy as GoogleStrategy } from 'passport-google-oauth20'
import { findOrCreateGoogleAccount } from '../services/googleService.js'

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        // GOOGLE_CALLBACK_URL pins the callback to the frontend's domain when the API is
        // reached through its /api proxy, so the session cookies are first-party.
        // Unset: a relative URL, built from the incoming request (fine on localhost).
        callbackURL: process.env.GOOGLE_CALLBACK_URL || '/api/auth/google/callback',
        proxy: true,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const user = await findOrCreateGoogleAccount(profile)
          return done(null, user)
        } catch (err) {
          return done(err, null)
        }
      }
    )
  )
} else {
  console.warn('[passport] WARNING: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing. Google OAuth strategy disabled.')
}

export default passport
