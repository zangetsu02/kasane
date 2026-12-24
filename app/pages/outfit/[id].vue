<script setup lang="ts">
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
  <section v-if="outfit" class="space-y-4">
    <NuxtLink to="/outfit" class="text-sm text-stone-500">← Outfit</NuxtLink>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">{{ outfit.name || 'Outfit' }}</h1>
      <button class="btn btn-danger" @click="remove">Elimina</button>
    </div>
    <p v-if="outfit.incomplete" class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
      Un capo di questo outfit è stato eliminato: scegline un altro per completarlo.
    </p>
    <OutfitBuilder :key="outfit.garments.map(g => g.id).join()" :initial="outfit.garments" :name="outfit.name" :busy="busy" @save="save" />
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <p v-if="saved" class="text-sm text-green-700 dark:text-green-400" role="status">Salvato</p>
  </section>
  <p v-else-if="loadError" class="py-16 text-center text-stone-500">Outfit non trovato.</p>
</template>
