import { toHttp } from '../../utils/http'
import { describeWardrobe } from '../../utils/queue'

export default defineEventHandler(() => toHttp(() => describeWardrobe()))
