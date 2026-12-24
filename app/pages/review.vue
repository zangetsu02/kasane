<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import type { GarmentPatch } from '~~/shared/schemas'
import { SEASONS, type Season } from '~~/shared/domain'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/da-rivedere' })

const { t } = useI18n()
useHead({ title: () => t('review.title') })
const { data: queue, refresh: refreshQueue } = await useFetch<GarmentDTO[]>('/api/garments', { query: { status: 'review' }, default: () => [] })
const { counts, refresh: refreshCounts } = useCounts()

// Refetch the queue whenever the processing count drops (a cutout finished).
watch(() => counts.value.processing, (now, before) => { if (now < before) refreshQueue() })
onMounted(refreshCounts)

const current = computed(() => queue.value.find(g => g.status !== 'processing') ?? null)
const processing = computed(() => queue.value.filter(g => g.status === 'processing').length)
const showOriginal = ref(false)
const { busy, error, fields: errors, run } = useSaveAction('review.failed')

// Consecutive uploads tend to be similar garments: reuse the last confirmed seasons.
// Styles come from the category instead (defaultStyles), so only seasons are remembered.
const defaults = useStoredRef<{ seasons: Season[] } | undefined>('armadio:last-confirmed-v2', undefined, (v) => {
  const seasons = (v as { seasons?: unknown } | null)?.seasons
  return Array.isArray(seasons) ? { seasons: seasons.map(currentId).filter((s): s is Season => SEASONS.some(x => x === s)) } : undefined
})

const act = (fn: () => Promise<unknown>) => run(async () => {
  await fn()
  showOriginal.value = false
  await Promise.all([refreshQueue(), refreshCounts()])
})

const confirm = (patch: GarmentPatch) => act(async () => {
  await $fetch(garmentUrl(current.value!.id), { method: 'PATCH', body: { ...patch, useOriginal: showOriginal.value, confirm: true } })
  defaults.value = { seasons: patch.seasons ?? [] }
})
const retry = () => act(() => $fetch(`/api/garments/${current.value!.id}/retry`, { method: 'POST' }))
const discard = () => act(() => $fetch(garmentUrl(current.value!.id), { method: 'DELETE' }))
</script>

<template>
  <section class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <h1 class="title">{{ $t('review.title') }}</h1>
      <p class="label flex items-center gap-1.5 text-mute">
        {{ $t('review.toConfirm', { n: queue.length - processing }) }}
        <template v-if="processing"> · <Loader2 class="size-3 animate-spin" aria-hidden="true" /> {{ $t('review.processing', { n: processing }) }}</template>
      </p>
    </header>

    <div v-if="current" :key="current.id" class="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16">
      <div>
        <GarmentImage :garment="current" :show-original="showOriginal" class="aspect-[4/5]" />
        <div v-if="current.status !== 'error'" class="flex justify-center gap-6" role="group" :aria-label="$t('review.image')">
          <button type="button" class="label min-h-11 underline-offset-[6px]" :class="showOriginal ? 'text-mute' : 'underline'" :aria-pressed="!showOriginal" @click="showOriginal = false">{{ $t('review.cutout') }}</button>
          <button type="button" class="label min-h-11 underline-offset-[6px]" :class="showOriginal ? 'underline' : 'text-mute'" :aria-pressed="showOriginal" @click="showOriginal = true">{{ $t('review.original') }}</button>
        </div>
      </div>

      <div v-if="current.status === 'error'" class="space-y-6">
        <p class="border-l border-alert pl-4 text-alert">{{ current.error && errorText($t, current.error) }}</p>
        <div class="flex flex-col gap-2 sm:flex-row">
          <button class="btn btn-primary" :disabled="busy" @click="retry">{{ $t('common.retry') }}</button>
          <button class="btn btn-danger" :disabled="busy" @click="discard">{{ $t('review.discard') }}</button>
        </div>
      </div>
      <div v-else>
        <GarmentForm :garment="current" :defaults="defaults" :submit-label="$t('review.confirm')" :busy="busy" :errors="errors" @save="confirm">
          <template #actions>
            <button type="button" class="btn" :disabled="busy" @click="retry">{{ $t('review.recut') }}</button>
            <button type="button" class="btn btn-danger" :disabled="busy" @click="discard">{{ $t('review.discard') }}</button>
          </template>
        </GarmentForm>
        <p v-if="error && !Object.keys(errors).length" class="pt-3 text-alert">{{ error }}</p>
      </div>
    </div>

    <div v-else-if="processing" class="flex flex-col items-center gap-4 py-24">
      <Loader2 class="size-6 animate-spin stroke-[1.25]" aria-hidden="true" />
      <p class="label">{{ $t('review.removing') }}</p>
    </div>
    <div v-else class="flex flex-col items-center gap-5 py-24">
      <p class="label">{{ $t('review.empty') }}</p>
      <NuxtLink to="/carica" class="btn">{{ $t('review.uploadMore') }}</NuxtLink>
    </div>
  </section>
</template>
