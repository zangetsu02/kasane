import { SLOTS } from '~~/shared/domain'
import type { Slot } from '~~/shared/domain'

export type GarmentType = { id: string, slot: Slot, label: string, builtin: boolean }

export function useGarmentTypes() {
  const { data, refresh } = useFetch<GarmentType[]>('/api/garment-types', { key: 'garment-types', default: () => [] })
  const bySlot = computed(() => Object.fromEntries(SLOTS.map(s => [s, data.value.filter(t => t.slot === s)])) as Record<Slot, GarmentType[]>)
  async function create(slot: Slot, label: string) {
    const t = await $fetch<GarmentType>('/api/garment-types', { method: 'POST', body: { slot, label } })
    await refresh()
    return t
  }
  return { types: data, bySlot, create }
}
