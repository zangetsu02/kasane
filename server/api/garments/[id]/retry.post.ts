import { retryGarment } from '../../../utils/garments'
import { toHttp } from '../../../utils/http'

export default defineEventHandler((event) => {
  toHttp(() => { void retryGarment(getRouterParam(event, 'id')!) })
  return { ok: true }
})
