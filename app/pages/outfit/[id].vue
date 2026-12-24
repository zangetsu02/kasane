<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import type { OutfitDTO } from '~~/shared/types'

const id = useRoute().params.id as string
const { data: outfit, error: loadError, refresh } = await useFetch<OutfitDTO>(`/api/outfits/${id}`)
const { t } = useI18n()
useHead({ title: () => outfit.value?.name || t('common.outfit') })
const { busy, error, saved, run } = useSaveAction()
const save = (body: { name: string | null, items: unknown[] }) => run(async () => {
  const o = outfit.value!
  await $fetch(`/api/outfits/${id}`, { method: 'PATCH', body: { ...body, origin: o.origin, style: o.style, season: o.season } })
  await refresh()
})
async function remove() {
  if (!window.confirm(t('outfit.confirmDelete'))) return
  await $fetch(`/api/outfits/${id}`, { method: 'DELETE' })
  await navigateTo('/outfit')
}
</script>

<template>
  <section v-if="outfit" class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.outfits') }}</NuxtLink>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h1 class="title">{{ outfit.name || $t('common.outfit') }}</h1>
      <button class="link text-alert" @click="remove">{{ $t('outfit.delete') }}</button>
    </div>
    <p v-if="outfit.incomplete" class="border-l border-warn pl-4 text-warn">
      {{ $t('outfit.incompleteNote') }}
    </p>
    <OutfitBuilder :key="outfit.garments.map(g => g.id).join()" :initial="outfit.garments" :name="outfit.name" :busy="busy" @save="save" />
    <p v-if="error" class="text-alert">{{ error }}</p>
    <p v-if="saved" class="label" role="status">{{ $t('common.saved') }}</p>
  </section>
  <div v-else-if="loadError" class="flex flex-col items-center gap-5 py-24">
    <p class="label">{{ $t('outfit.notFound') }}</p>
    <NuxtLink to="/outfit" class="btn">{{ $t('outfit.back') }}</NuxtLink>
  </div>
</template>
