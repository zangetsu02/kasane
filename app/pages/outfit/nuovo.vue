<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import type { GarmentDTO } from '~~/server/utils/garments'

useHead({ title: 'Componi · Armadio' })
// "Cambia capo" from a proposal lands here with the garments already chosen.
const route = useRoute()
const ids = String(route.query.items ?? '').split(',').filter(Boolean)
const { data: all } = await useFetch<GarmentDTO[]>('/api/garments', { default: () => [] })
const initial = computed(() => all.value.filter(g => ids.includes(g.id)))
const busy = ref(false)
const error = ref('')

async function save(body: { name: string | null, items: unknown[] }) {
  busy.value = true
  error.value = ''
  try {
    const o = await $fetch<{ id: string }>('/api/outfits', { method: 'POST', body: { ...body, origin: route.query.from === 'generated' ? 'generated' : 'manual', formality: route.query.formality || null, season: route.query.season || null } })
    await navigateTo(`/outfit/${o.id}`)
  } catch (e: any) {
    error.value = e?.data?.message ?? 'Salvataggio non riuscito'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />Outfit</NuxtLink>
    <h1 class="title">Componi</h1>
    <OutfitBuilder v-if="all" :key="initial.length" :initial="initial" :busy="busy" @save="save" />
    <p v-if="error" class="text-alert">{{ error }}</p>
  </section>
</template>
