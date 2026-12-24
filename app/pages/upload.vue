<script setup lang="ts">
import { Camera, ImagePlus } from '@lucide/vue'
import { sharedUrl } from '~~/shared/share'

// Italian URL kept: links, bookmarks and the Android share target use it.
definePageMeta({ path: '/carica' })

useHead({ title: 'Carica · Armadio' })
const { add, items } = useUploader()
const { counts, refresh } = useCounts()
const waiting = computed(() => counts.value.review + counts.value.error)
// "Condividi → Armadio" on Android opens /carica?text=…: start the import straight away.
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
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-8">
    <header class="space-y-4">
      <h1 class="title">Carica</h1>
      <p class="max-w-[60ch] text-mute">Incolla il link di un capo comprato online, oppure scegli una o più foto: lo sfondo viene tolto in automatico. Poi le confermi in “Da rivedere”.</p>
    </header>

    <NuxtLink v-if="waiting && !items.length" to="/da-rivedere" class="flex min-h-11 items-center justify-between gap-4 bg-ground px-4 py-3">
      <span>{{ waiting === 1 ? '1 capo da confermare' : `${waiting} capi da confermare` }}</span>
      <span class="label underline underline-offset-[5px]">Da rivedere</span>
    </NuxtLink>

    <LinkImport ref="linkImport" :initial-url="shared" />

    <h2 class="label border-t border-line pt-8">Dalle foto</h2>

    <div class="grid gap-0.5 sm:grid-cols-1">
      <label class="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 bg-ground p-8 text-center transition-colors hover:bg-line focus-within:outline focus-within:outline-1">
        <ImagePlus class="size-6 stroke-[1.25]" aria-hidden="true" />
        <span class="label">Scegli foto</span>
        <span class="text-mute">Anche tante insieme, dalla galleria o dal PC</span>
        <input type="file" accept="image/*" multiple class="sr-only" @change="onFiles">
      </label>
      <label class="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-3 bg-ground p-6 text-center transition-colors hover:bg-line focus-within:outline focus-within:outline-1 sm:hidden">
        <Camera class="size-6 stroke-[1.25]" aria-hidden="true" />
        <span class="label">Scatta foto</span>
        <input type="file" accept="image/*" capture="environment" class="sr-only" @change="onFiles">
      </label>
    </div>

    <div v-if="items.length" class="space-y-4">
      <div class="flex items-baseline justify-between">
        <p class="label" aria-live="polite">Caricate {{ done }} di {{ items.length }}</p>
        <p v-if="failed.length" class="label text-alert">{{ failed.length }} non riuscite</p>
      </div>
      <div class="h-px bg-line">
        <div class="h-px bg-ink transition-[width] duration-500 ease-out" :style="{ width: `${(done + failed.length) / items.length * 100}%` }" />
      </div>
      <ul v-if="failed.length" class="space-y-1 text-alert">
        <li v-for="f in failed" :key="f.name">{{ f.name }}: {{ f.error }}</li>
      </ul>
      <NuxtLink v-if="!active" to="/da-rivedere" class="btn btn-primary w-full sm:w-auto">Vai a “Da rivedere”</NuxtLink>
    </div>
  </section>
</template>
