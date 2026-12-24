<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import { SLOTS, SLOT_LABELS } from '~~/shared/domain'
import type { Filters } from '~/components/GarmentFilters.vue'

useHead({ title: 'Armadio' })
const filters = ref<Filters>({})
const { data, status } = await useFetch<GarmentDTO[]>('/api/garments', { query: filters, default: () => [] })
const groups = computed(() => SLOTS.map(s => ({ slot: s, items: data.value.filter(g => g.slot === s) })).filter(g => g.items.length))

// Garments per row, remembered separately for phone and PC: big to look, dense to search.
const MOBILE = [1, 2, 4] as const
const DESKTOP = [2, 4, 6] as const
const MOBILE_COLS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 4: 'grid-cols-4' } as const
const DESKTOP_COLS = { 2: 'md:grid-cols-2', 4: 'md:grid-cols-4', 6: 'md:grid-cols-6' } as const
const density = ref<{ m: typeof MOBILE[number], d: typeof DESKTOP[number] }>({ m: 2, d: 6 })
onMounted(() => {
  try { Object.assign(density.value, JSON.parse(localStorage.getItem('armadio:density') ?? '{}')) } catch { /* ignore */ }
})
function setDensity(k: 'm' | 'd', n: number) {
  const apply = () => {
    density.value = { ...density.value, [k]: n }
    localStorage.setItem('armadio:density', JSON.stringify(density.value))
  }
  if (document.startViewTransition) document.startViewTransition(apply)
  else apply()
}
const gridClass = computed(() => [MOBILE_COLS[density.value.m], DESKTOP_COLS[density.value.d]])
</script>

<template>
  <section>
    <header class="flex items-end justify-between gap-4 pb-4 md:pb-8">
      <h1 class="title">Armadio</h1>
      <span class="label text-mute">{{ data.length }} capi</span>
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

    <div v-for="g in groups" :key="g.slot" class="mt-4">
      <h2 class="label pb-2">{{ SLOT_LABELS[g.slot] }} <span class="ml-1.5 text-mute">{{ g.items.length }}</span></h2>
      <div class="grid gap-0.5" :class="gridClass">
        <GarmentCard v-for="item in g.items" :key="item.id" :garment="item" :caption-class="density.m === 4 && 'max-md:hidden'" />
      </div>
    </div>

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
