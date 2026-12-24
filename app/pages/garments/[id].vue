<script setup lang="ts">
import { ArrowLeft, ArrowUpRight } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import type { GarmentPatch } from '~~/shared/schemas'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/capi/:id' })

const route = useRoute()
const id = route.params.id as string
const { data: garment, error, refresh } = await useFetch<GarmentDTO>(`/api/garments/${id}`)
useHead({ title: () => `${garment.value?.name || garment.value?.typeLabel || 'Capo'} · Armadio` })

const { busy, fields: errors, saved, run } = useSaveAction()
const save = (patch: GarmentPatch) => run(async () => {
  await $fetch(garmentUrl(id), { method: 'PATCH', body: patch })
  await refresh()
})

async function remove() {
  if (!window.confirm('Eliminare questo capo? Verrà tolto anche dagli outfit salvati.')) return
  await $fetch(garmentUrl(id), { method: 'DELETE' })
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
        <!-- Unnamed garments are titled by their category: don't say it twice. -->
        <p v-if="garment.name || garment.brand" class="label text-mute">{{ [garment.brand, garment.typeLabel ?? 'Senza categoria'].filter(Boolean).join(' · ') }}</p>
        <a v-if="garment.sourceUrl" :href="garment.sourceUrl" target="_blank" rel="noopener" class="link">Vedi nel negozio<ArrowUpRight class="size-3.5" aria-hidden="true" /></a>
      </header>
      <NuxtLink :to="{ path: '/outfit/nuovo', query: { items: garment.id } }" class="btn w-full">Crea un outfit con questo</NuxtLink>
      <GarmentForm :key="garment.cutoutPath ?? ''" :garment="garment" submit-label="Salva modifiche" :busy="busy" :errors="errors" @save="save">
        <template #actions>
          <span v-if="saved" class="label self-center" role="status">Salvato</span>
        </template>
      </GarmentForm>
      <!-- Destroying sits apart from saving, so a hurried tap on "Salva" can never land on it. -->
      <div class="border-t border-line pt-6">
        <button type="button" class="link text-alert" @click="remove">Elimina il capo</button>
      </div>
    </div>
  </section>
  <div v-else-if="error" class="flex flex-col items-center gap-5 py-24">
    <p class="label">Capo non trovato</p>
    <NuxtLink to="/" class="btn">Torna all’armadio</NuxtLink>
  </div>
</template>
