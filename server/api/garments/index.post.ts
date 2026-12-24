import { createGarment } from '../../utils/garments'
import { toHttp } from '../../utils/http'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const created = await toHttp(() => createGarment(parts?.find(p => p.name === 'file' && p.filename)))
  setResponseStatus(event, 201)
  return created
})
