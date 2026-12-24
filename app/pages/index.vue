<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import { SLOTS, SLOT_LABELS } from '~~/shared/domain'
import type { Filters } from '~/components/GarmentFilters.vue'

useHead({ title: 'Armadio' })
const filters = ref<Filters>({})
const { data, status } = await useFetch<GarmentDTO[]>('/api/garments', { query: filters, default: () => [] })
const groups = computed(() => SLOTS.map(s => ({ slot: s, items: data.value.filter(g => g.slot === s) })).filter(g => g.items.length))
</script>

<template>
  <section class="space-y-4">
    <header class="flex items-baseline justify-between">
      <h1 class="text-2xl font-semibold">Armadio</h1>
      <span class="text-sm text-stone-500">{{ data.length }} capi</span>
    </header>
    <GarmentFilters v-model="filters" />

    <div v-for="g in groups" :key="g.slot">
      <h2 class="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-stone-500">{{ SLOT_LABELS[g.slot] }}</h2>
      <div class="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        <GarmentCard v-for="item in g.items" :key="item.id" :garment="item" />
      </div>
    </div>

    <div v-if="status !== 'pending' && !data.length" class="py-16 text-center text-stone-500">
      <p v-if="Object.values(filters).some(Boolean)">Nessun capo con questi filtri.</p>
      <template v-else>
        <p>L’armadio è vuoto.</p>
        <NuxtLink to="/carica" class="btn btn-primary mt-4">Carica i primi capi</NuxtLink>
      </template>
    </div>
  </section>
</template>
