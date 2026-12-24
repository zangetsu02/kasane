<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import type { GarmentPatch } from '~~/shared/schemas'

const route = useRoute()
const id = route.params.id as string
const { data: garment, error, refresh } = await useFetch<GarmentDTO>(`/api/garments/${id}`)
useHead({ title: () => `${garment.value?.name || garment.value?.typeLabel || 'Capo'} · Armadio` })

const busy = ref(false)
const errors = ref<Record<string, string>>({})
const saved = ref(false)

async function save(patch: GarmentPatch) {
  busy.value = true
  errors.value = {}
  try {
    await $fetch(`/api/garments/${id}`, { method: 'PATCH', body: patch })
    await refresh()
    saved.value = true
    setTimeout(() => (saved.value = false), 2000)
  } catch (e: any) {
    errors.value = e?.data?.data?.fields ?? {}
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm('Eliminare questo capo? Verrà tolto anche dagli outfit salvati.')) return
  await $fetch(`/api/garments/${id}`, { method: 'DELETE' })
  await navigateTo('/')
}
</script>

<template>
  <section v-if="garment" class="grid gap-6 md:grid-cols-2">
    <GarmentImage :garment="garment" class="aspect-square" />
    <div class="space-y-4">
      <NuxtLink to="/" class="text-sm text-stone-500">← Armadio</NuxtLink>
      <h1 class="text-2xl font-semibold">{{ garment.name || garment.typeLabel }}</h1>
      <GarmentForm :key="garment.cutoutPath ?? ''" :garment="garment" submit-label="Salva" :busy="busy" :errors="errors" @save="save">
        <template #actions>
          <button type="button" class="btn btn-danger" @click="remove">Elimina</button>
          <span v-if="saved" class="self-center text-sm text-green-700 dark:text-green-400" role="status">Salvato</span>
        </template>
      </GarmentForm>
    </div>
  </section>
  <p v-else-if="error" class="py-16 text-center text-stone-500">Capo non trovato.</p>
</template>
