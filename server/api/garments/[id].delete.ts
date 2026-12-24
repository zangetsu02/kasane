import { deleteGarment } from '../../utils/garments'
import { toHttp } from '../../utils/http'

export default defineEventHandler(async (event) => {
  await toHttp(() => deleteGarment(getRouterParam(event, 'id')!))
  setResponseStatus(event, 204)
  return null
})
