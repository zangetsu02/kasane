<script setup lang="ts">
import { Camera, ImagePlus } from '@lucide/vue'
import { sharedUrl } from '~~/shared/share'

// Italian URL kept: links, bookmarks and the Android share target use it.
definePageMeta({ path: '/carica' })

const { t } = useI18n()
useHead({ title: () => t('nav.upload') })
const { add, items } = useUploader()
const { counts, refresh } = useCounts()
const waiting = computed(() => counts.value.review + counts.value.error)
// "Condividi → Kasane" on Android opens /carica?text=…: start the import straight away.
const shared = sharedUrl(useRoute().query)
const linkImport = useTemplateRef('linkImport')
onMounted(() => { if (shared) linkImport.value?.read() })

async function onFiles(e: Event) {
  const input = e.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  if (!files.length) return
  const run = add(files)
  // Start polling as soon as the first files land, not only at the end of the batch.
  setTimeout(refresh, 800)
  await run
  await refresh()
}
const done = computed(() => items.value.filter(i => i.state === 'done').length)
const failed = computed(() => items.value.filter(i => i.state === 'failed'))
const active = computed(() => items.value.some(i => i.state === 'queued' || i.state === 'uploading'))
// A network failure has no response body, only its own message.
const failure = (e: unknown) => apiError(e, t, (e as Error | null)?.message ?? t('upload.failed')).message
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-8">
    <header class="space-y-4">
      <h1 class="title">{{ $t('nav.upload') }}</h1>
      <p class="max-w-[60ch] text-mute">{{ $t('upload.intro') }}</p>
    </header>

    <NuxtLink v-if="waiting && !items.length" to="/da-rivedere" class="flex min-h-11 items-center justify-between gap-4 bg-ground px-4 py-3">
      <span>{{ $t('upload.waiting', waiting) }}</span>
      <span class="label underline underline-offset-[5px]">{{ $t('review.title') }}</span>
    </NuxtLink>

    <LinkImport ref="linkImport" :initial-url="shared" />

    <h2 class="label border-t border-line pt-8">{{ $t('upload.fromPhotos') }}</h2>

    <div class="grid gap-0.5 sm:grid-cols-1">
      <label class="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 bg-ground p-8 text-center transition-colors hover:bg-line focus-within:outline focus-within:outline-1">
        <ImagePlus class="size-6 stroke-[1.25]" aria-hidden="true" />
        <span class="label">{{ $t('upload.choose') }}</span>
        <span class="text-mute">{{ $t('upload.chooseHint') }}</span>
        <input type="file" accept="image/*" multiple class="sr-only" @change="onFiles">
      </label>
      <label class="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-3 bg-ground p-6 text-center transition-colors hover:bg-line focus-within:outline focus-within:outline-1 sm:hidden">
        <Camera class="size-6 stroke-[1.25]" aria-hidden="true" />
        <span class="label">{{ $t('upload.camera') }}</span>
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
      <NuxtLink v-if="!active" to="/da-rivedere" class="btn btn-primary w-full sm:w-auto">{{ $t('upload.goToReview') }}</NuxtLink>
    </div>
  </section>
</template>
