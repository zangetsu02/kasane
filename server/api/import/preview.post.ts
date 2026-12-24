import { toHttp } from '../../utils/http'
import { createPreview } from '../../utils/imports'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ url?: unknown }>(event)
  return toHttp(() => createPreview(typeof body?.url === 'string' ? body.url : ''))
})
