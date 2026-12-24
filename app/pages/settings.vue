<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { GENDER_SETTINGS, type GenderSetting } from '~~/shared/domain'
import type { Settings } from '~~/shared/types'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/impostazioni' })

const { t, locale, locales, setLocale } = useI18n()
useHead({ title: () => t('settings.title') })
const { settings, save } = useSettings()
const options = computed(() => GENDER_SETTINGS.map(value => ({ value, label: t(`genders.${value}`) })))
// Each language named in itself; the choice stays on this device (a cookie), not on the server.
const languages = computed(() => locales.value.map(l => ({ value: l.code, label: l.name ?? l.code })))
const language = computed({ get: () => [locale.value], set: ([l]) => { if (l) setLocale(l) } })
const saved = ref(false)
const error = ref('')
async function store(next: Partial<Settings>) {
  error.value = ''
  saved.value = false
  try {
    await save(next)
    saved.value = true
  } catch {
    error.value = t('settings.saveFailed')
  }
}
const gender = computed<GenderSetting[]>({
  get: () => [settings.value.gender],
  set: ([g]) => g && store({ gender: g })
})

type AiChoice = 'off' | 'on'
const aiOptions = computed(() => (['off', 'on'] as const).map(value => ({ value, label: t(`settings.aiChoice.${value}`) })))
const ai = computed<AiChoice[]>({
  get: (): AiChoice[] => [settings.value.ai ? 'on' : 'off'],
  set: (v: AiChoice[]) => { if (v[0]) store({ ai: v[0] === 'on' }) }
})

// Describing the wardrobe loads the model first: about a minute the first time, then a moment per garment.
const describing = ref(false)
const described = ref('')
async function describeWardrobe() {
  describing.value = true
  described.value = ''
  try {
    const { described: n } = await $fetch<{ described: number }>('/api/garments/describe', { method: 'POST' })
    described.value = n ? t('settings.described', { n }, n) : t('settings.nothingToDescribe')
  } catch (e) {
    described.value = apiError(e, t, t('settings.describeFailed')).message
  } finally {
    describing.value = false
  }
}
</script>

<template>
  <section class="max-w-[60ch] space-y-8">
    <NuxtLink to="/" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.wardrobe') }}</NuxtLink>
    <h1 class="title">{{ $t('settings.title') }}</h1>
    <div class="space-y-2">
      <ChipGroup v-model="gender" :options="options" :label="$t('settings.categories')" />
      <p class="text-mute">{{ $t('settings.categoriesHint') }}</p>
    </div>
    <div class="space-y-2 border-t border-line pt-8">
      <ChipGroup v-model="ai" :options="aiOptions" :label="$t('settings.ai')" />
      <p class="text-mute">{{ $t('settings.aiHint') }}</p>
      <div v-if="settings.ai" class="flex flex-wrap items-center gap-4 pt-2">
        <button type="button" class="btn" :disabled="describing" @click="describeWardrobe">{{ describing ? $t('settings.describing') : $t('settings.describe') }}</button>
        <p v-if="described" class="label text-mute" role="status">{{ described }}</p>
      </div>
    </div>
    <div class="border-t border-line pt-8">
      <ChipGroup v-model="language" :options="languages" :label="$t('settings.language')" />
    </div>
    <p v-if="saved" class="label text-mute" role="status">{{ $t('common.saved') }}</p>
    <p v-if="error" class="text-alert" role="alert">{{ error }}</p>
  </section>
</template>
