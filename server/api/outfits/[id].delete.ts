import { toHttp } from '../../utils/http'
import { deleteOutfit } from '../../utils/outfits'

export default defineEventHandler((event) => {
  toHttp(() => deleteOutfit(getRouterParam(event, 'id')!))
  setResponseStatus(event, 204)
  return null
})
