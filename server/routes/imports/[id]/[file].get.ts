import { readFile } from 'node:fs/promises'
import { typeOfFile } from '../../../utils/image-formats'
import { previewFile } from '../../../utils/imports'

export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file') ?? ''
  const full = await previewFile(getRouterParam(event, 'id') ?? '', file)
  if (!full) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', typeOfFile(file))
  setHeader(event, 'Cache-Control', 'private, max-age=1800')
  return readFile(full)
})
