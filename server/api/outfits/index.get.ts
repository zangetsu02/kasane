import { listOutfits } from '../../utils/outfits'

export default defineEventHandler((event) => {
  const { garment } = getQuery(event)
  return listOutfits(typeof garment === 'string' ? garment : undefined)
})
