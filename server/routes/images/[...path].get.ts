import { typeOfFile } from '../../utils/image-formats'
import { imagePath } from '../../utils/storage'

export default defineEventHandler(async (event) => {
  let full: string
  try {
    full = imagePath(getRouterParam(event, 'path') ?? '')
  } catch {
    throw createError({ statusCode: 400 })
  }
  // Paths are immutable per garment version (a re-cut rewrites them, the UI busts with ?v=).
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return serveStatic(event, {
    getContents: () => import('node:fs/promises').then(fs => fs.readFile(full)),
    getMeta: () => import('node:fs/promises').then(fs => fs.stat(full)).then(s => ({
      size: s.size, mtime: s.mtime, type: typeOfFile(full)
    })).catch(() => undefined)
  })
})
