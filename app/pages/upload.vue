<script setup lang="ts">
import { Camera, ImagePlus } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import { sharedUrl } from '~~/shared/share'

// Italian URL kept: links, bookmarks and the Android share target use it.
definePageMeta({ path: '/carica' })

const { t } = useI18n()
useHead({ title: () => t('nav.upload') })
const { add, items } = useUploader()
const { counts, refresh } = useCounts()
const { typeName } = useLabels()
onMounted(refresh)
const waiting = computed(() => counts.value.review + counts.value.error)
// "Condividi → Kasane" on Android opens /carica?text=…: start the import straight away.
const shared = sharedUrl(useRoute().query)
const linkImport = useTemplateRef('linkImport')
onMounted(() => { if (shared) linkImport.value?.read() })

// What is waiting for review sits on this page too, with the cutouts still running.
const { data: queue, refresh: refreshQueue } = useFetch<GarmentDTO[]>('/api/garments', { query: { status: 'review' }, default: () => [], server: false })
watch(() => [counts.value.processing, counts.value.review], () => refreshQueue())
const ready = computed(() => queue.value.filter(g => g.status === 'review').length)
const cutting = computed(() => queue.value.filter(g => g.status === 'processing').length)

async function onFiles(e: Event) {
  const input = e.target as HTMLInputElement
  await upload([...(input.files ?? [])])
  input.value = ''
}
// On the PC photos can also be dropped onto the area.
const dragging = ref(false)
function onDrop(e: DragEvent) {
  dragging.value = false
  upload([...(e.dataTransfer?.files ?? [])].filter(f => f.type.startsWith('image/')))
}
async function upload(files: File[]) {
  if (!files.length) return
  const run = add(files)
  // Start polling as soon as the first files land, not only at the end of the batch.
  setTimeout(refresh, 800)
  await run
  await refresh()
}
const done = computed(() => items.value.filter(i => i.state === 'done').length)
const failed = computed(() => items.value.filter(i => i.state === 'failed'))
// A network failure has no response body, only its own message.
const failure = (e: unknown) => apiError(e, t, (e as Error | null)?.message ?? t('upload.failed')).message
</script>

<template>
  <section class="space-y-8">
    <header class="space-y-4">
      <h1 class="title">{{ $t('nav.upload') }}</h1>
      <p class="max-w-[60ch] text-mute">{{ $t('upload.intro') }}</p>
    </header>

    <div class="grid gap-10 md:grid-cols-2 md:gap-16">
      <div class="space-y-6">
        <div class="grid grid-cols-2 gap-0.5 md:grid-cols-1">
          <label
            class="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-3 bg-ground p-6 text-center transition-colors hover:bg-line focus-within:outline focus-within:outline-1 md:min-h-56"
            :class="dragging && 'bg-line'" @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="onDrop"
          >
            <ImagePlus class="size-6 stroke-[1.25]" aria-hidden="true" />
            <span class="label">{{ $t('upload.choose') }}</span>
            <span class="text-mute md:hidden">{{ $t('upload.chooseHint') }}</span>
            <span class="hidden text-mute md:inline">{{ $t('upload.chooseHintPc') }}</span>
            <input type="file" accept="image/*" multiple class="sr-only" @change="onFiles">
          </label>
          <label class="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-3 bg-ground p-6 text-center transition-colors hover:bg-line focus-within:outline focus-within:outline-1 md:hidden">
            <Camera class="size-6 stroke-[1.25]" aria-hidden="true" />
            <span class="label">{{ $t('upload.camera') }}</span>
            <span class="text-mute">{{ $t('upload.cameraHint') }}</span>
            <input type="file" accept="image/*" capture="environment" class="sr-only" @change="onFiles">
          </label>
        </div>

        <div v-if="items.length" class="space-y-4">
          <div class="flex items-baseline justify-between">
            <p class="label" aria-live="polite">{{ $t('upload.progress', { done, total: items.length }) }}</p>
            <p v-if="failed.length" class="label text-alert">{{ $t('upload.failedCount', { n: failed.length }) }}</p>
          </div>
          <div class="h-px bg-line">
            <div class="h-px bg-ink transition-[width] duration-500 ease-out" :style="{ width: `${(done + failed.length) / items.length * 100}%` }" />
          </div>
          <ul v-if="failed.length" class="space-y-1 text-alert">
            <li v-for="f in failed" :key="f.name">{{ f.name }}: {{ failure(f.error) }}</li>
          </ul>
        </div>

        <LinkImport ref="linkImport" :initial-url="shared" />
      </div>

      <section class="space-y-4 border-t border-line pt-8 md:border-0 md:pt-0" aria-labelledby="waiting">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="waiting" class="label">{{ $t('review.title') }}</h2>
          <p class="label text-mute" aria-live="polite">{{ $t('upload.queueState', { ready, cutting }) }}</p>
        </div>
        <p v-if="!queue.length" class="text-mute">{{ $t('upload.nothingWaiting') }}</p>
        <ul v-else class="grid grid-cols-3 gap-0.5 sm:grid-cols-4">
          <li v-for="g in queue.slice(0, 8)" :key="g.id" class="min-w-0">
            <GarmentImage :garment="g" thumb class="aspect-[3/4]" :class="g.status === 'processing' && 'animate-pulse opacity-60'" />
            <p class="label flex items-center gap-1 truncate px-1 pb-2 pt-1.5" :class="g.status !== 'review' && 'text-mute'">
              <span class="truncate" :class="g.status === 'error' && 'text-alert'">{{ g.status === 'processing' ? $t('upload.cutting') : g.status === 'error' ? $t('upload.cutFailed') : (g.name || typeName(g) || $t('common.garment')) }}</span>
              <AiTag v-if="g.status === 'review' && g.suggested.length" class="!ml-0 shrink-0" />
            </p>
          </li>
        </ul>
        <NuxtLink v-if="ready || waiting" to="/da-rivedere" class="btn btn-primary w-full">{{ $t('upload.reviewReady', ready || waiting) }}</NuxtLink>
      </section>
    </div>
  </section>
</template>
