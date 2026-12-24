import { randomUUID } from 'node:crypto'
import { garments } from '../../database/schema'
import { useDb } from '../../utils/db'
import { extensionOf, MAX_IMAGE_BYTES } from '../../utils/image-formats'
import { enqueue } from '../../utils/queue'
import { writeImage } from '../../utils/storage'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'file' && p.filename)
  if (!file) throw createError({ statusCode: 400, message: 'Nessun file' })
  if (!file.type?.startsWith('image/')) throw createError({ statusCode: 415, message: 'Formato non supportato' })
  if (file.data.length > MAX_IMAGE_BYTES) throw createError({ statusCode: 413, message: 'File troppo grande (max 25 MB)' })

  const id = randomUUID()
  const originalPath = await writeImage(id, `original.${extensionOf(file.type) ?? 'img'}`, file.data)
  useDb().insert(garments).values({ id, status: 'processing', originalPath, createdAt: Date.now() }).run()
  enqueue(id)
  setResponseStatus(event, 201)
  return { id }
})
