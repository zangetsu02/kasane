<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { GENDER_SETTINGS, GENDER_SETTING_LABELS, type GenderSetting } from '~~/shared/domain'
import type { Settings } from '~~/shared/types'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/impostazioni' })

useHead({ title: 'Impostazioni · Kasane' })
const { settings, save } = useSettings()
const options = GENDER_SETTINGS.map(value => ({ value, label: GENDER_SETTING_LABELS[value] }))
const saved = ref(false)
const error = ref('')
async function store(next: Partial<Settings>) {
  error.value = ''
  saved.value = false
  try {
    await save(next)
    saved.value = true
  } catch {
    error.value = 'Non sono riuscito a salvare. Riprova.'
  }
}
const gender = computed<GenderSetting[]>({
  get: () => [settings.value.gender],
  set: ([g]) => g && store({ gender: g })
})

type AiChoice = 'off' | 'on'
const aiOptions: { value: AiChoice, label: string }[] = [{ value: 'off', label: 'Spenta' }, { value: 'on', label: 'Accesa' }]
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
    described.value = n ? `${n} ${n === 1 ? 'capo completato' : 'capi completati'}` : 'Nessun capo da completare'
  } catch (e) {
    described.value = apiError(e, 'Non sono riuscito a descrivere i capi. Riprova.').message
  } finally {
    describing.value = false
  }
}
</script>

<template>
  <section class="max-w-[60ch] space-y-8">
    <NuxtLink to="/" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />Armadio</NuxtLink>
    <h1 class="title">Impostazioni</h1>
    <div class="space-y-2">
      <ChipGroup v-model="gender" :options="options" label="Categorie da mostrare" />
      <p class="text-mute">Nasconde le categorie da uomo o da donna quando scegli la categoria di un capo. I capi che hai già si vedono sempre.</p>
    </div>
    <div class="space-y-2 border-t border-line pt-8">
      <ChipGroup v-model="ai" :options="aiOptions" label="Descrizione automatica dei capi" />
      <p class="text-mute">Quando carichi un capo, un modello di AI guarda la foto e suggerisce categoria, fantasia e vestibilità. Gira su questo server: le foto non escono da casa. Al primo uso scarica il modello (circa 800 MB, un paio di minuti). Controlli sempre tu in “Da rivedere”.</p>
      <div v-if="settings.ai" class="flex flex-wrap items-center gap-4 pt-2">
        <button type="button" class="btn" :disabled="describing" @click="describeWardrobe">{{ describing ? 'Sto guardando i capi…' : 'Descrivi i capi che hai già' }}</button>
        <p v-if="described" class="label text-mute" role="status">{{ described }}</p>
      </div>
    </div>
    <p v-if="saved" class="label text-mute" role="status">Salvato</p>
    <p v-if="error" class="text-alert" role="alert">{{ error }}</p>
  </section>
</template>
