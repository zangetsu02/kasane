<script setup lang="ts">
import { Settings } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import { SECTION_LABELS } from '~~/shared/domain'
import type { Filters } from '~/components/GarmentFilters.vue'

useHead({ title: 'Armadio · Kasane' })
const filters = ref<Filters>({})
const { data, status } = await useFetch<GarmentDTO[]>('/api/garments', { query: filters, default: () => [] })
const { types } = useGarmentTypes()
// One group per category, in shop order.
const groups = computed(() => {
  const known = new Set(types.value.map(t => t.id))
  const out = types.value
    .map(t => ({ id: t.id, label: t.label, section: t.section as string | null, items: data.value.filter(g => g.typeId === t.id) }))
    .filter(g => g.items.length)
  const loose = data.value.filter(g => !g.typeId || !known.has(g.typeId))
  // Until the categories load, every garment would look uncategorised: wait for them.
  if (loose.length && types.value.length) out.push({ id: 'none', label: 'Senza categoria', section: null, items: loose })
  return out
})
// One continuous grid per section, the category named over its first garment: categories share rows
// like a catalogue sheet instead of each leaving a half-empty row.
const sections = computed(() => {
  const out: { id: string, heading: string | null, tiles: { garment: GarmentDTO, category: string | null, count: number }[] }[] = []
  for (const g of groups.value) {
    const id = g.section ?? 'none'
    let s = out.at(-1)
    if (s?.id !== id) out.push(s = { id, heading: g.section ? SECTION_LABELS[g.section as keyof typeof SECTION_LABELS] : null, tiles: [] })
    s.tiles.push(...g.items.map((garment, i) => ({ garment, category: i === 0 ? g.label : null, count: g.items.length })))
  }
  return out
})

// Garments per row, remembered separately for phone and PC: big to look, dense to search.
const MOBILE = [1, 2, 4] as const
const DESKTOP = [2, 4, 6] as const
const MOBILE_COLS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 4: 'grid-cols-4' } as const
const DESKTOP_COLS = { 2: 'md:grid-cols-2', 4: 'md:grid-cols-4', 6: 'md:grid-cols-6' } as const
type Density = { m: typeof MOBILE[number], d: typeof DESKTOP[number] }
const DEFAULT_DENSITY: Density = { m: 2, d: 6 }
const density = useStoredRef<Density>('armadio:density', DEFAULT_DENSITY, (v) => {
  const d = { ...DEFAULT_DENSITY, ...(v as Partial<Density>) }
  return MOBILE.includes(d.m) && DESKTOP.includes(d.d) ? d : undefined
})
function setDensity(k: 'm' | 'd', n: number) {
  const apply = () => (density.value = { ...density.value, [k]: n })
  if (document.startViewTransition) document.startViewTransition(apply)
  else apply()
}
const gridClass = computed(() => [MOBILE_COLS[density.value.m], DESKTOP_COLS[density.value.d]])
</script>

<template>
  <section>
    <header class="flex items-end justify-between gap-4 pb-4 md:pb-8">
      <h1 class="title">Kasane</h1>
      <div class="flex items-center gap-2">
        <span class="label text-mute">{{ data.length }} capi</span>
        <NuxtLink to="/impostazioni" class="grid size-11 place-items-center" aria-label="Impostazioni"><Settings class="size-4" aria-hidden="true" /></NuxtLink>
      </div>
    </header>
    <GarmentFilters v-model="filters" />
    <div class="flex items-center justify-between">
      <span class="label text-mute">{{ Object.values(filters).some(Boolean) ? 'Filtrati' : 'Tutti' }}</span>
      <div class="flex" role="group" aria-label="Capi per riga">
        <template v-for="(set, k) in { m: MOBILE, d: DESKTOP }" :key="k">
          <button
            v-for="n in set" :key="n" type="button" class="label size-11 underline-offset-[5px]"
            :class="[k === 'm' ? 'md:hidden' : 'hidden md:block', density[k] === n ? 'underline' : 'text-mute']"
            :aria-pressed="density[k] === n" :aria-label="`${n} per riga`" @click="setDensity(k, n)"
          >{{ n }}</button>
        </template>
      </div>
    </div>

    <section v-for="s in sections" :key="s.id" class="mt-4" :aria-label="s.heading ?? 'Senza categoria'">
      <h2 v-if="s.heading" class="label border-t border-line pb-2 pt-6 text-mute">{{ s.heading }}</h2>
      <div class="grid gap-x-0.5" :class="gridClass">
        <div v-for="t in s.tiles" :key="t.garment.id" class="min-w-0">
          <!-- Same height on every tile, named or not, so the images line up across a row. -->
          <h3 v-if="t.category" class="label h-8 truncate pt-3">{{ t.category }}<span class="ml-1.5 text-mute">{{ t.count }}</span></h3>
          <div v-else class="h-8" aria-hidden="true" />
          <GarmentCard :garment="t.garment" :caption-class="density.m === 4 && 'max-md:hidden'" />
        </div>
      </div>
    </section>

    <div v-if="status !== 'pending' && !data.length" class="flex flex-col items-center gap-5 py-24 text-center">
      <template v-if="Object.values(filters).some(Boolean)">
        <p class="label">Nessun capo con questi filtri</p>
        <button type="button" class="btn" @click="filters = {}">Togli i filtri</button>
      </template>
      <template v-else>
        <p class="label">L’armadio è vuoto</p>
        <NuxtLink to="/carica" class="btn btn-primary">Carica i primi capi</NuxtLink>
      </template>
    </div>
  </section>
</template>
