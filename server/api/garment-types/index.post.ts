import { createType } from '../../utils/garments'
import { toHttp } from '../../utils/http'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  setResponseStatus(event, 201)
  return toHttp(() => createType(body))
})
