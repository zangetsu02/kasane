import { toHttp } from '../../utils/http'
import { createOutfit } from '../../utils/outfits'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  setResponseStatus(event, 201)
  return toHttp(() => createOutfit(body))
})
