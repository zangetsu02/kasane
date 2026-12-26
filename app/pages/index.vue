<script setup lang="ts">
import { X } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import type { Filters } from '~/components/GarmentFilters.vue'

const { t } = useI18n()
const { category } = useLabels()
// What each set filter says, so it shows as a chip that removes it.
const activeFilters = computed(() => {
  const f = filters.value
  const type = types.value.find(x => x.id === f.typeId)
  return [
    type && { key: 'typeId' as const, label: category(type.id, type.label)! },
    f.family && { key: 'family' as const, label: t(`families.${f.family}`) },
    f.style && { key: 'style' as const, label: t(`styles.${f.style}`) },
    f.season && { key: 'season' as const, label: t(`seasons.${f.season}`) }
  ].filter(x => !!x)
})
useHead({ title: () => t('nav.wardrobe') })
const filters = ref<Filters>({})
const { types } = useGarmentTypes()
const { data, status } = await useFetch<GarmentDTO[]>('/api/garments', { query: filters, default: () => [] })
// One group per category, in shop order.
const groups = computed(() => {
  const known = new Set(types.value.map(x => x.id))
  const out = types.value
    .map(x => ({ id: x.id, label: category(x.id, x.label), section: x.section as string | null, items: data.value.filter(g => g.typeId === x.id) }))
    .filter(g => g.items.length)
  const loose = data.value.filter(g => !g.typeId || !known.has(g.typeId))
  // Until the categories load, every garment would look uncategorised: wait for them.
  if (loose.length && types.value.length) out.push({ id: 'none', label: t('common.uncategorised'), section: null, items: loose })
  return out
})
// One continuous grid per section, the category named over its first garment: categories share rows
// like a catalogue sheet instead of each leaving a half-empty row.
const sections = computed(() => {
  const out: { id: string, heading: string | null, tiles: { garment: GarmentDTO, category: string | null, count: number }[] }[] = []
  for (const g of groups.value) {
    const id = g.section ?? 'none'
    let s = out.at(-1)
    if (s?.id !== id) out.push(s = { id, heading: g.section ? t(`sections.${g.section}`) : null, tiles: [] })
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
    <!-- The name sits in the menu bar on the PC; the count and settings close the filter line. -->
    <header class="flex items-end justify-between gap-4 pb-4 md:pb-0">
      <h1 class="title md:sr-only">Kasane</h1>
      <div class="flex items-center gap-2 md:hidden">
        <WardrobeTools :count="data.length" />
      </div>
    </header>
    <div class="flex items-center gap-6">
      <GarmentFilters v-model="filters" class="flex-1" />
      <div class="hidden items-center gap-2 md:flex">
        <WardrobeTools :count="data.length" />
      </div>
    </div>
    <div class="flex items-center justify-between">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <span v-if="!activeFilters.length" class="label text-mute">{{ $t('wardrobe.all') }}</span>
        <button v-for="f in activeFilters" :key="f.key" type="button" class="label flex min-h-11 items-center gap-1.5 border border-ink px-3 hover:bg-ground" :aria-label="$t('wardrobe.removeFilter', { value: f.label })" @click="filters = { ...filters, [f.key]: undefined }">
          {{ f.label }}<X class="size-3" aria-hidden="true" />
        </button>
      </div>
      <div class="flex" role="group" :aria-label="$t('wardrobe.perRowGroup')">
        <template v-for="(set, k) in { m: MOBILE, d: DESKTOP }" :key="k">
          <button
            v-for="n in set" :key="n" type="button" class="label h-11 w-11 text-right underline-offset-[5px]"
            :class="[k === 'm' ? 'md:hidden' : 'hidden md:block', density[k] === n ? 'underline' : 'text-mute']"
            :aria-pressed="density[k] === n" :aria-label="$t('wardrobe.perRow', { n })" @click="setDensity(k, n)"
          >{{ n }}</button>
        </template>
      </div>
    </div>

    <!-- A filter change keeps the old grid, dimmed, until the new one arrives. -->
    <div class="transition-opacity duration-200" :class="status === 'pending' && 'opacity-40'" :aria-busy="status === 'pending'">
    <section v-for="s in sections" :key="s.id" class="mt-4" :aria-label="s.heading ?? $t('common.uncategorised')">
      <h2 v-if="s.heading" class="label border-t border-line pb-2 pt-6 text-mute">{{ s.heading }}</h2>
      <div class="grid gap-x-0.5" :class="gridClass">
        <div v-for="tile in s.tiles" :key="tile.garment.id" class="min-w-0">
          <!-- Same height on every tile, named or not, so the images line up across a row. -->
          <h3 v-if="tile.category" class="label h-8 truncate pt-3">{{ tile.category }}<span class="ml-1.5 text-mute">{{ tile.count }}</span></h3>
          <div v-else class="h-8" aria-hidden="true" />
          <GarmentCard :garment="tile.garment" :caption-class="density.m === 4 && 'max-md:hidden'" />
        </div>
      </div>
    </section>
    </div>

    <div v-if="status !== 'pending' && !data.length" class="flex flex-col items-center gap-5 py-24 text-center">
      <template v-if="Object.values(filters).some(Boolean)">
        <p class="label">{{ $t('wardrobe.noMatch') }}</p>
        <button type="button" class="btn" @click="filters = {}">{{ $t('wardrobe.clearFilters') }}</button>
      </template>
      <template v-else>
        <p class="label">{{ $t('common.emptyWardrobe') }}</p>
        <NuxtLink to="/carica" class="btn btn-primary">{{ $t('common.uploadFirst') }}</NuxtLink>
      </template>
    </div>
  </section>
</template>
