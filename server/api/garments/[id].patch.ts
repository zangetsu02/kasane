import { patchGarment } from '../../utils/garments'
import { toHttp } from '../../utils/http'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  return toHttp(() => patchGarment(getRouterParam(event, 'id')!, body))
})
