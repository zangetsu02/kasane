<script setup lang="ts">
import { ArrowLeft, ArrowUpRight } from '@lucide/vue'
import { SLOT_LABELS } from '~~/shared/domain'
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
  <section v-if="garment" class="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16">
    <div>
      <NuxtLink to="/" class="link -mt-3 md:hidden"><ArrowLeft class="size-3.5" aria-hidden="true" />Armadio</NuxtLink>
      <GarmentImage :garment="garment" class="aspect-[4/5] md:sticky md:top-6" />
    </div>
    <div class="space-y-8">
      <NuxtLink to="/" class="link hidden md:inline-flex"><ArrowLeft class="size-3.5" aria-hidden="true" />Armadio</NuxtLink>
      <header class="space-y-1.5">
        <h1 class="text-base font-normal uppercase tracking-[.12em]">{{ garment.name || garment.typeLabel }}</h1>
        <p class="label text-mute">{{ [garment.brand, garment.slot ? SLOT_LABELS[garment.slot] : 'Senza slot'].filter(Boolean).join(' · ') }}</p>
        <a v-if="garment.sourceUrl" :href="garment.sourceUrl" target="_blank" rel="noopener" class="link">Vedi nel negozio<ArrowUpRight class="size-3.5" aria-hidden="true" /></a>
      </header>
      <NuxtLink :to="{ path: '/outfit/nuovo', query: { items: garment.id } }" class="btn w-full">Crea un outfit con questo</NuxtLink>
      <GarmentForm :key="garment.cutoutPath ?? ''" :garment="garment" submit-label="Salva modifiche" :busy="busy" :errors="errors" @save="save">
        <template #actions>
          <button type="button" class="btn btn-danger" @click="remove">Elimina</button>
          <span v-if="saved" class="label self-center" role="status">Salvato</span>
        </template>
      </GarmentForm>
    </div>
  </section>
  <div v-else-if="error" class="flex flex-col items-center gap-5 py-24">
    <p class="label">Capo non trovato</p>
    <NuxtLink to="/" class="btn">Torna all’armadio</NuxtLink>
  </div>
</template>
