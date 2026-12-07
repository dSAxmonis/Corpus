import { v2 as cloudinary } from 'cloudinary'

/**
 * Cloudinary as an opaque blob store: `raw` + `authenticated` assets, so they
 * can't be fetched without a signed URL. Blobs are encrypted before upload,
 * so Cloudinary only ever holds ciphertext.
 * Note: Cloudinary's free plan caps raw files at 10 MB.
 */
export function createCloudinaryDriver() {
  const opts = { resource_type: 'raw', type: 'authenticated' }
  return {
    name: 'cloudinary',
    put(key, buffer) {
      return new Promise((resolve, reject) => {
        cloudinary.uploader
          .upload_stream({ ...opts, public_id: key, overwrite: true }, err => (err ? reject(err) : resolve()))
          .end(buffer)
      })
    },
    async get(key) {
      const url = cloudinary.utils.private_download_url(key, '', {
        ...opts,
        expires_at: Math.floor(Date.now() / 1000) + 60,
      })
      const res = await fetch(url)
      if (!res.ok) throw new Error(`[storage] download failed (${res.status})`)
      return Buffer.from(await res.arrayBuffer())
    },
    async del(key) {
      await cloudinary.uploader.destroy(key, { ...opts, invalidate: true })
    },
  }
}
