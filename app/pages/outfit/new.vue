<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/outfit/nuovo' })

const { t } = useI18n()
useHead({ title: () => t('compose.title') })
// "Cambia capo" from a proposal lands here with the garments already chosen.
const route = useRoute()
const ids = String(route.query.items ?? '').split(',').filter(Boolean)
const { data: all } = await useFetch<GarmentDTO[]>('/api/garments', { default: () => [] })
const initial = computed(() => all.value.filter(g => ids.includes(g.id)))
const { busy, error, run } = useSaveAction()
const save = (body: { name: string | null, items: unknown[] }) => run(async () => {
  const o = await $fetch<{ id: string }>('/api/outfits', { method: 'POST', body: { ...body, origin: route.query.from === 'generated' ? 'generated' : 'manual', style: route.query.style || null, season: route.query.season || null } })
  await navigateTo(`/outfit/${o.id}`)
})
</script>

<template>
  <section class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.outfits') }}</NuxtLink>
    <h1 class="title">{{ $t('compose.title') }}</h1>
    <OutfitBuilder v-if="all" :key="initial.length" :initial="initial" :busy="busy" @save="save" />
    <p v-if="error" class="text-alert">{{ error }}</p>
  </section>
</template>
