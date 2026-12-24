import { listGarments, type GarmentQuery } from '../../utils/garments'

export default defineEventHandler(event => listGarments(getQuery(event) as GarmentQuery))
