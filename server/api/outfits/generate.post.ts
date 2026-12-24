import { toHttp } from '../../utils/http'
import { generate } from '../../utils/outfits'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  return toHttp(() => generate(body))
})
