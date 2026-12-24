<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import type { GarmentDTO } from '~~/server/utils/garments'
import type { GarmentPatch } from '~~/shared/schemas'
import type { Formality, Season } from '~~/shared/domain'

useHead({ title: 'Da rivedere · Armadio' })
const { data: queue, refresh: refreshQueue } = await useFetch<GarmentDTO[]>('/api/garments', { query: { status: 'review' }, default: () => [] })
const { counts, refresh: refreshCounts } = useCounts()

// Refetch the queue whenever the processing count drops (a cutout finished).
watch(() => counts.value.processing, (now, before) => { if (now < before) refreshQueue() })
onMounted(refreshCounts)

const current = computed(() => queue.value.find(g => g.status !== 'processing') ?? null)
const processing = computed(() => queue.value.filter(g => g.status === 'processing').length)
const showOriginal = ref(false)
const busy = ref(false)
const errors = ref<Record<string, string>>({})

// Consecutive uploads tend to be similar garments: reuse the last confirmed choices.
const defaults = useLocalStorageDefaults()

async function act(fn: () => Promise<unknown>) {
  busy.value = true
  errors.value = {}
  try {
    await fn()
    showOriginal.value = false
    await Promise.all([refreshQueue(), refreshCounts()])
  } catch (e: any) {
    errors.value = e?.data?.data?.fields ?? { _: e?.data?.message ?? 'Operazione non riuscita' }
  } finally {
    busy.value = false
  }
}

const confirm = (patch: GarmentPatch) => act(async () => {
  await $fetch(`/api/garments/${current.value!.id}`, { method: 'PATCH', body: { ...patch, useOriginal: showOriginal.value, confirm: true } })
  defaults.save({ formality: patch.formality as Formality[], seasons: patch.seasons as Season[] })
})
const retry = () => act(() => $fetch(`/api/garments/${current.value!.id}/retry`, { method: 'POST' }))
const discard = () => act(() => $fetch(`/api/garments/${current.value!.id}`, { method: 'DELETE' }))
</script>

<template>
  <section class="space-y-4">
    <header class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h1 class="text-2xl font-semibold">Da rivedere</h1>
      <p class="text-sm text-stone-500">
        {{ queue.length - processing }} da confermare
        <span v-if="processing" class="inline-flex items-center gap-1"> · <Loader2 class="size-3.5 animate-spin" aria-hidden="true" /> {{ processing }} in elaborazione</span>
      </p>
    </header>

    <div v-if="current" :key="current.id" class="grid gap-6 md:grid-cols-2">
      <div class="space-y-2">
        <GarmentImage :garment="current" :show-original="showOriginal" class="aspect-square" />
        <div v-if="current.status !== 'error'" class="flex justify-center gap-1 text-sm" role="group" aria-label="Immagine da usare">
          <button type="button" class="rounded-full px-3 py-1" :class="!showOriginal && 'bg-stone-200 dark:bg-stone-800'" :aria-pressed="!showOriginal" @click="showOriginal = false">Scontornato</button>
          <button type="button" class="rounded-full px-3 py-1" :class="showOriginal && 'bg-stone-200 dark:bg-stone-800'" :aria-pressed="showOriginal" @click="showOriginal = true">Originale</button>
        </div>
      </div>

      <div v-if="current.status === 'error'" class="space-y-4">
        <p class="rounded-lg bg-red-50 p-3 text-red-700 dark:bg-red-950 dark:text-red-300">{{ current.error }}</p>
        <div class="flex gap-2">
          <button class="btn btn-primary" :disabled="busy" @click="retry">Riprova</button>
          <button class="btn btn-danger" :disabled="busy" @click="discard">Scarta</button>
        </div>
      </div>
      <GarmentForm v-else :garment="current" :defaults="defaults.value" submit-label="Conferma" :busy="busy" :errors="errors" @save="confirm">
        <template #actions>
          <button type="button" class="btn" :disabled="busy" @click="retry">Rifai scontorno</button>
          <button type="button" class="btn btn-danger" :disabled="busy" @click="discard">Scarta</button>
        </template>
      </GarmentForm>
      <p v-if="errors._" class="text-sm text-red-600">{{ errors._ }}</p>
    </div>

    <div v-else-if="processing" class="flex flex-col items-center gap-3 py-16 text-stone-500">
      <Loader2 class="size-8 animate-spin" aria-hidden="true" />
      <p>Sto togliendo lo sfondo…</p>
    </div>
    <div v-else class="py-16 text-center text-stone-500">
      <p>Niente da rivedere.</p>
      <NuxtLink to="/carica" class="btn mt-4">Carica altre foto</NuxtLink>
    </div>
  </section>
</template>
