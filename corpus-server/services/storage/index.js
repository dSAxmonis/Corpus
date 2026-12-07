import { getEnv } from '../../config/env.js'
import { createLocalDriver } from './localDriver.js'
import { createCloudinaryDriver } from './cloudinaryDriver.js'
import { getUserCipher } from '../crypto.js'

/**
 * Encrypted blob storage behind a driver interface: put / get / del.
 * Swapping Cloudinary for S3 or R2 means adding one driver file.
 *
 * Files are encrypted with the owner's DEK before they leave the process,
 * with AAD bound to the owning item, so a blob can't be swapped between items.
 */
let driver
export function getStorage() {
  if (driver) return driver
  const env = getEnv()
  const name = env.STORAGE_DRIVER || (process.env.CLOUDINARY_CLOUD_NAME ? 'cloudinary' : 'local')
  driver = name === 'cloudinary' ? createCloudinaryDriver() : createLocalDriver(env.STORAGE_DIR)
  return driver
}
export const resetStorage = () => { driver = undefined }

// No file extension: Cloudinary refuses raw uploads ending in .bin, and the
// blob is ciphertext anyway. (Already-stored files keep their saved key.)
export const fileKey = (userId, itemId) => `corpus/files/u/${userId}/${itemId}`
const ctx = itemId => `File.${itemId}`

export async function putEncryptedFile({ userId, itemId, buffer }) {
  const cipher = await getUserCipher(userId)
  const key = fileKey(userId, itemId)
  await getStorage().put(key, cipher.encryptBytes(buffer, ctx(itemId)))
  return key
}

export async function getDecryptedFile({ userId, itemId, key }) {
  const cipher = await getUserCipher(userId)
  return cipher.decryptBytes(await getStorage().get(key), ctx(itemId))
}

export async function deleteFile(key) {
  if (!key) return
  try {
    await getStorage().del(key)
  } catch (err) {
    console.warn('[storage] delete failed:', err.message)
  }
}
