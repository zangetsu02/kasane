import { listGarments } from '../../utils/garments'
import { garmentQuerySchema } from '../../../shared/schemas'

export default defineEventHandler(async event => listGarments(await getValidatedQuery(event, garmentQuerySchema.parse)))
