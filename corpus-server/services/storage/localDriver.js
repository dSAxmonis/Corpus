import fs from 'fs/promises'
import path from 'path'

/** Filesystem blob store — for development and tests. Blobs are already encrypted. */
export function createLocalDriver(rootDir) {
  const root = path.resolve(rootDir)
  const resolve = key => {
    const full = path.resolve(root, key)
    if (!full.startsWith(root + path.sep)) throw new Error('[storage] invalid key')
    return full
  }
  return {
    name: 'local',
    async put(key, buffer) {
      const file = resolve(key)
      await fs.mkdir(path.dirname(file), { recursive: true })
      await fs.writeFile(file, buffer, { mode: 0o600 })
    },
    async get(key) {
      return fs.readFile(resolve(key))
    },
    async del(key) {
      await fs.rm(resolve(key), { force: true })
    },
  }
}
