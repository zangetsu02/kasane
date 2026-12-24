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
  <section class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <h1 class="title">Da rivedere</h1>
      <p class="label flex items-center gap-1.5 text-mute">
        {{ queue.length - processing }} da confermare
        <template v-if="processing"> · <Loader2 class="size-3 animate-spin" aria-hidden="true" /> {{ processing }} in elaborazione</template>
      </p>
    </header>

    <div v-if="current" :key="current.id" class="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16">
      <div>
        <GarmentImage :garment="current" :show-original="showOriginal" class="aspect-[4/5]" />
        <div v-if="current.status !== 'error'" class="flex justify-center gap-6" role="group" aria-label="Immagine da usare">
          <button type="button" class="label min-h-11 underline-offset-[6px]" :class="showOriginal ? 'text-mute' : 'underline'" :aria-pressed="!showOriginal" @click="showOriginal = false">Scontornato</button>
          <button type="button" class="label min-h-11 underline-offset-[6px]" :class="showOriginal ? 'underline' : 'text-mute'" :aria-pressed="showOriginal" @click="showOriginal = true">Originale</button>
        </div>
      </div>

      <div v-if="current.status === 'error'" class="space-y-6">
        <p class="border-l border-alert pl-4 text-alert">{{ current.error }}</p>
        <div class="flex flex-col gap-2 sm:flex-row">
          <button class="btn btn-primary" :disabled="busy" @click="retry">Riprova</button>
          <button class="btn btn-danger" :disabled="busy" @click="discard">Scarta</button>
        </div>
      </div>
      <div v-else>
        <GarmentForm :garment="current" :defaults="defaults.value" submit-label="Conferma" :busy="busy" :errors="errors" @save="confirm">
          <template #actions>
            <button type="button" class="btn" :disabled="busy" @click="retry">Rifai scontorno</button>
            <button type="button" class="btn btn-danger" :disabled="busy" @click="discard">Scarta</button>
          </template>
        </GarmentForm>
        <p v-if="errors._" class="pt-3 text-alert">{{ errors._ }}</p>
      </div>
    </div>

    <div v-else-if="processing" class="flex flex-col items-center gap-4 py-24">
      <Loader2 class="size-6 animate-spin stroke-[1.25]" aria-hidden="true" />
      <p class="label">Sto togliendo lo sfondo…</p>
    </div>
    <div v-else class="flex flex-col items-center gap-5 py-24">
      <p class="label">Niente da rivedere</p>
      <NuxtLink to="/carica" class="btn">Carica altre foto</NuxtLink>
    </div>
  </section>
</template>
