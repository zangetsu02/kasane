<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { GENDER_SETTINGS, type GenderSetting } from '~~/shared/domain'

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
const gender = computed<GenderSetting[]>({
  get: () => [settings.value.gender],
  set: async ([g]) => {
    if (!g) return
    error.value = ''
    saved.value = false
    try {
      await save({ gender: g })
      saved.value = true
    } catch {
      error.value = t('settings.saveFailed')
    }
  }
})
</script>

<template>
  <section class="max-w-[60ch] space-y-8">
    <NuxtLink to="/" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.wardrobe') }}</NuxtLink>
    <h1 class="title">{{ $t('settings.title') }}</h1>
    <div class="space-y-2">
      <ChipGroup v-model="gender" :options="options" :label="$t('settings.categories')" />
      <p class="text-mute">{{ $t('settings.categoriesHint') }}</p>
      <p v-if="saved" class="label text-mute" role="status">{{ $t('common.saved') }}</p>
      <p v-if="error" class="text-alert" role="alert">{{ error }}</p>
    </div>
    <ChipGroup v-model="language" :options="languages" :label="$t('settings.language')" />
  </section>
</template>
