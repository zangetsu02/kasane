<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import type { OutfitDTO } from '~~/server/utils/outfits'

const id = useRoute().params.id as string
const { data: outfit, error: loadError, refresh } = await useFetch<OutfitDTO>(`/api/outfits/${id}`)
useHead({ title: () => `${outfit.value?.name || 'Outfit'} · Armadio` })
const busy = ref(false)
const error = ref('')
const saved = ref(false)

async function save(body: { name: string | null, items: unknown[] }) {
  busy.value = true
  error.value = ''
  try {
    const o = outfit.value!
    await $fetch(`/api/outfits/${id}`, { method: 'PATCH', body: { ...body, origin: o.origin, formality: o.formality, season: o.season } })
    await refresh()
    saved.value = true
    setTimeout(() => (saved.value = false), 2000)
  } catch (e: any) {
    error.value = e?.data?.message ?? 'Salvataggio non riuscito'
  } finally {
    busy.value = false
  }
}
async function remove() {
  if (!window.confirm('Eliminare questo outfit?')) return
  await $fetch(`/api/outfits/${id}`, { method: 'DELETE' })
  await navigateTo('/outfit')
}
</script>

<template>
  <section v-if="outfit" class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />Outfit</NuxtLink>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h1 class="title">{{ outfit.name || 'Outfit' }}</h1>
      <button class="link text-alert" @click="remove">Elimina outfit</button>
    </div>
    <p v-if="outfit.incomplete" class="border-l border-warn pl-4 text-warn">
      Un capo di questo outfit è stato eliminato: scegline un altro per completarlo.
    </p>
    <OutfitBuilder :key="outfit.garments.map(g => g.id).join()" :initial="outfit.garments" :name="outfit.name" :busy="busy" @save="save" />
    <p v-if="error" class="text-alert">{{ error }}</p>
    <p v-if="saved" class="label" role="status">Salvato</p>
  </section>
  <div v-else-if="loadError" class="flex flex-col items-center gap-5 py-24">
    <p class="label">Outfit non trovato</p>
    <NuxtLink to="/outfit" class="btn">Torna agli outfit</NuxtLink>
  </div>
</template>
