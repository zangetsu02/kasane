import { toHttp } from '../../utils/http'
import { updateOutfit } from '../../utils/outfits'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  return toHttp(() => updateOutfit(getRouterParam(event, 'id')!, body))
})
