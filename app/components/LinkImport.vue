<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import type { Preview } from '~~/shared/types'

const props = defineProps<{ initialUrl?: string | null }>()
const { refresh } = useCounts()
const { t } = useI18n()

const url = ref(props.initialUrl ?? '')
const state = ref<'idle' | 'reading' | 'chosen' | 'saving'>('idle')
const preview = ref<Preview | null>(null)
const chosen = ref(0)
const name = ref('')
const error = ref('')
const added = ref(false)

async function read() {
  if (!url.value.trim()) return
  state.value = 'reading'
  error.value = ''
  added.value = false
  try {
    preview.value = await $fetch<Preview>('/api/import/preview', { method: 'POST', body: { url: url.value.trim() } })
    chosen.value = preview.value.suggested
    name.value = preview.value.name
    state.value = 'chosen'
  } catch (e) {
    error.value = apiError(e, t, t('errors.pageReadFailed')).message
    state.value = 'idle'
  }
}

async function add() {
  if (!preview.value) return
  state.value = 'saving'
  error.value = ''
  try {
    await $fetch('/api/import', { method: 'POST', body: { previewId: preview.value.previewId, image: chosen.value, name: name.value.trim() || null } })
    reset()
    added.value = true
    await refresh()
  } catch (e) {
    error.value = apiError(e, t, t('import.addFailed')).message
    state.value = 'chosen'
  }
}

function reset() {
  preview.value = null
  url.value = ''
  name.value = ''
  state.value = 'idle'
}

defineExpose({ read })
</script>

<template>
  <section class="space-y-4" aria-labelledby="link-import">
    <h2 id="link-import" class="label">{{ $t('import.title') }}</h2>

    <form v-if="state === 'idle' || state === 'reading'" class="flex items-end gap-3" @submit.prevent="read">
      <input v-model="url" type="url" inputmode="url" class="field" :placeholder="$t('import.placeholder')" :aria-label="$t('import.url')" :disabled="state === 'reading'">
      <button type="submit" class="btn btn-primary shrink-0" :disabled="state === 'reading' || !url.trim()">{{ $t('import.submit') }}</button>
    </form>
    <p v-if="state === 'reading'" class="label flex items-center gap-2 text-mute" role="status">
      <Loader2 class="size-3.5 animate-spin" aria-hidden="true" />{{ $t('import.reading') }}
    </p>

    <div v-if="preview && (state === 'chosen' || state === 'saving')" class="space-y-5">
      <p v-if="preview.brand" class="label text-mute">{{ preview.brand }}</p>
      <div class="-mx-4 flex gap-0.5 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" :aria-label="$t('import.photos')">
        <button
          v-for="(src, i) in preview.images" :key="src" type="button"
          class="relative w-32 shrink-0 bg-ground md:w-40" :aria-pressed="chosen === i" :aria-label="$t('import.photo', { n: i + 1 })"
          @click="chosen = i"
        >
          <img :src="src" alt="" class="aspect-[3/4] w-full object-contain p-[8%]" :class="chosen !== i && 'opacity-70'">
          <span v-if="chosen === i" class="label absolute left-2 top-2 bg-ink px-1.5 text-paper">{{ $t('import.chosen') }}</span>
        </button>
      </div>
      <p class="text-mute">{{ $t('import.hint') }}</p>
      <input v-model="name" class="field" :placeholder="$t('common.optionalName')" :aria-label="$t('import.name')" maxlength="80">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="button" class="btn btn-primary sm:min-w-44" :disabled="state === 'saving'" @click="add">{{ $t('common.add') }}</button>
        <button type="button" class="link justify-center" :disabled="state === 'saving'" @click="reset">{{ $t('common.cancel') }}</button>
      </div>
    </div>

    <p v-if="error" class="text-alert" role="alert">{{ error }}</p>
    <i18n-t v-if="added" keypath="import.added" tag="p" class="flex flex-wrap items-center gap-x-2" role="status" scope="global">
      <template #link><NuxtLink to="/da-rivedere" class="link !min-h-0 underline">{{ $t('review.title') }}</NuxtLink></template>
    </i18n-t>
  </section>
</template>
