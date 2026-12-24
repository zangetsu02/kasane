import { readFile } from 'node:fs/promises'
import { previewFile } from '../../../utils/imports'

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif' }

export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file') ?? ''
  const full = await previewFile(getRouterParam(event, 'id') ?? '', file)
  if (!full) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', TYPES[file.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream')
  setHeader(event, 'Cache-Control', 'private, max-age=1800')
  return readFile(full)
})
