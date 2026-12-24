import { SECTIONS, SLOTS, type Section, type Slot } from '~~/shared/domain'
import type { GarmentType } from '~~/shared/types'

/** Categories in shop order (the API sorts them). */
export function useGarmentTypes() {
  const { data, refresh } = useFetch<GarmentType[]>('/api/garment-types', { key: 'garment-types', default: () => [] })
  const bySlot = computed(() => Object.fromEntries(SLOTS.map(s => [s, data.value.filter(t => t.slot === s)])) as Record<Slot, GarmentType[]>)
  const bySection = computed(() => Object.fromEntries(SECTIONS.map(s => [s, data.value.filter(t => t.section === s)])) as Record<Section, GarmentType[]>)
  async function create(slot: Slot, label: string) {
    const t = await $fetch<GarmentType>('/api/garment-types', { method: 'POST', body: { slot, label } })
    await refresh()
    return t
  }
  return { types: data, bySlot, bySection, create }
}
