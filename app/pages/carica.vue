<script setup lang="ts">
import { Camera, ImagePlus } from '@lucide/vue'

useHead({ title: 'Carica · Armadio' })
const { add, items } = useUploader()
const { refresh } = useCounts()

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
  <section class="space-y-6">
    <header>
      <h1 class="text-2xl font-semibold">Carica capi</h1>
      <p class="mt-1 text-sm text-stone-500">Scegli una o più foto: lo sfondo viene tolto in automatico. Poi le confermi in “Da rivedere”.</p>
    </header>

    <div class="grid gap-3 sm:grid-cols-2">
      <label class="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-8 text-center hover:border-stone-500 dark:border-stone-700">
        <ImagePlus class="size-8 text-stone-400" aria-hidden="true" />
        <span class="font-medium">Scegli foto</span>
        <span class="text-xs text-stone-500">Anche tante insieme, dalla galleria o dal PC</span>
        <input type="file" accept="image/*" multiple class="sr-only" @change="onFiles">
      </label>
      <label class="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-8 text-center hover:border-stone-500 sm:hidden dark:border-stone-700">
        <Camera class="size-8 text-stone-400" aria-hidden="true" />
        <span class="font-medium">Scatta foto</span>
        <input type="file" accept="image/*" capture="environment" class="sr-only" @change="onFiles">
      </label>
    </div>

    <div v-if="items.length" class="space-y-3">
      <p class="text-sm" aria-live="polite">
        Caricate {{ done }} di {{ items.length }}<span v-if="failed.length"> · {{ failed.length }} non riuscite</span>
      </p>
      <div class="h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
        <div class="h-full bg-stone-900 transition-all dark:bg-stone-100" :style="{ width: `${(done + failed.length) / items.length * 100}%` }" />
      </div>
      <ul v-if="failed.length" class="space-y-1 text-sm text-red-600">
        <li v-for="f in failed" :key="f.name">{{ f.name }}: {{ f.error }}</li>
      </ul>
      <NuxtLink v-if="!active" to="/da-rivedere" class="btn btn-primary">Vai a “Da rivedere”</NuxtLink>
    </div>
  </section>
</template>
