import { toHttp } from '../../utils/http'
import { getOutfit } from '../../utils/outfits'

export default defineEventHandler(event => toHttp(() => getOutfit(getRouterParam(event, 'id')!)))
