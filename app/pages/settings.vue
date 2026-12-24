<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { GENDER_SETTINGS, GENDER_SETTING_LABELS, type GenderSetting } from '~~/shared/domain'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/impostazioni' })

useHead({ title: 'Impostazioni · Armadio' })
const { settings, save } = useSettings()
const options = GENDER_SETTINGS.map(value => ({ value, label: GENDER_SETTING_LABELS[value] }))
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
      error.value = 'Non sono riuscito a salvare. Riprova.'
    }
  }
})
</script>

<template>
  <section class="max-w-[60ch] space-y-8">
    <NuxtLink to="/" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />Armadio</NuxtLink>
    <h1 class="title">Impostazioni</h1>
    <div class="space-y-2">
      <ChipGroup v-model="gender" :options="options" label="Categorie da mostrare" />
      <p class="text-mute">Nasconde le categorie da uomo o da donna quando scegli la categoria di un capo. I capi che hai già si vedono sempre.</p>
      <p v-if="saved" class="label text-mute" role="status">Salvato</p>
      <p v-if="error" class="text-alert" role="alert">{{ error }}</p>
    </div>
  </section>
</template>
