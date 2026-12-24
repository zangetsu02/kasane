import { getGarment } from '../../utils/garments'
import { toHttp } from '../../utils/http'

export default defineEventHandler(event => toHttp(() => getGarment(getRouterParam(event, 'id')!)))
