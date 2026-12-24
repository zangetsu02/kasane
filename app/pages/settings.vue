<script setup lang="ts">
import { ArrowLeft, Loader2, X } from '@lucide/vue'
import { COLOR_FAMILIES, PAIR_KINDS, type ColorFamily, type ColourPair } from '~~/shared/color'
import { GENDER_SETTINGS, OUTFIT_RULES, type GenderSetting, type OutfitRuleId } from '~~/shared/domain'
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

const ruleOn = (r: OutfitRuleId) => !settings.value.rulesOff.includes(r)
const toggleRule = (r: OutfitRuleId) => store({ rulesOff: ruleOn(r) ? [...settings.value.rulesOff, r] : settings.value.rulesOff.filter(x => x !== r) })

// The owner's own pairs: pick never/always and two colours, then add.
type Kind = ColourPair['kind']
const kindGroups = computed(() => [{ options: PAIR_KINDS.map(value => ({ value, label: t(`settings.pairKind.${value}`) })) }])
const colourGroups = computed(() => [{ options: COLOR_FAMILIES.map(value => ({ value, label: t(`families.${value}`) })) }])
const newKind = ref<Kind | undefined>('never')
const newA = ref<ColorFamily>()
const newB = ref<ColorFamily>()
const samePair = (p: ColourPair, a: ColorFamily, b: ColorFamily) => (p.a === a && p.b === b) || (p.a === b && p.b === a)
function addPair() {
  if (!newKind.value || !newA.value || !newB.value) return
  const a = newA.value, b = newB.value
  // A pair says one thing: the new one replaces an older never/always for the same two colours.
  store({ colourPairs: [...settings.value.colourPairs.filter(p => !samePair(p, a, b)), { a, b, kind: newKind.value }] })
  newA.value = newB.value = undefined
}
const removePair = (p: ColourPair) => store({ colourPairs: settings.value.colourPairs.filter(x => x !== p) })
const pairText = (p: ColourPair) => t(`settings.pair.${p.kind}`, { a: t(`families.${p.a}`), b: t(`families.${p.b}`).toLocaleLowerCase(locale.value) })

type AiChoice = 'off' | 'on'
const aiOptions = computed(() => (['off', 'on'] as const).map(value => ({ value, label: t(`settings.aiChoice.${value}`) })))
const ai = computed<AiChoice[]>({
  get: (): AiChoice[] => [settings.value.ai ? 'on' : 'off'],
  set: (v: AiChoice[]) => { if (v[0]) store({ ai: v[0] === 'on' }) }
})

// While the model downloads or the wardrobe is being described, the page asks the server how far it has got.
type AiStatus = { model: { state: 'missing' | 'downloading' | 'ready', downloadedMb: number }, describing: { done: number, total: number } | null }
const status = ref<AiStatus | null>(null)
const describing = ref(false)
const described = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
async function refreshStatus() {
  clearTimeout(timer)
  if (!settings.value.ai) return
  status.value = await $fetch<AiStatus>('/api/ai/status').catch(() => status.value)
  if (describing.value || status.value?.model.state === 'downloading') timer = setTimeout(refreshStatus, 1000)
}
watch(() => settings.value.ai, refreshStatus, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

const modelLine = computed(() => {
  const s = status.value
  if (s?.describing) return t('settings.describingProgress', { done: s.describing.done, total: s.describing.total })
  if (s?.model.state === 'downloading') return t('settings.modelDownloading', { mb: s.model.downloadedMb })
  return s?.model.state === 'ready' ? t('settings.modelReady') : t('settings.modelMissing')
})
const working = computed(() => describing.value || status.value?.model.state === 'downloading')

async function describeWardrobe() {
  describing.value = true
  described.value = ''
  refreshStatus()
  try {
    const { described: n, looked } = await $fetch<{ described: number, looked: number }>('/api/garments/describe', { method: 'POST' })
    const unsure = looked - n
    described.value = !looked
      ? t('settings.nothingToDescribe')
      : [n && t('settings.described', { n }, n), unsure && t('settings.unsure', { n: unsure }, unsure)].filter(Boolean).join(' ')
  } catch (e) {
    described.value = apiError(e, t, t('settings.describeFailed')).message
  } finally {
    describing.value = false
    refreshStatus()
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
      <p class="text-mute">{{ $t('settings.aiPrivacy') }}</p>
      <div v-if="settings.ai" class="space-y-4 pt-4">
        <p class="label flex min-h-4 items-center gap-1.5" role="status">
          <Loader2 v-if="working" class="size-3 animate-spin" aria-hidden="true" />{{ modelLine }}
        </p>
        <button type="button" class="btn" :disabled="describing" @click="describeWardrobe">{{ describing ? $t('settings.describing') : $t('settings.describe') }}</button>
        <p v-if="described" class="text-mute" role="status">{{ described }}</p>
      </div>
    </div>
    <section class="space-y-4 border-t border-line pt-8" aria-labelledby="outfit-rules">
      <div class="space-y-2">
        <h2 id="outfit-rules" class="label">{{ $t('settings.rules') }}</h2>
        <p class="text-mute">{{ $t('settings.rulesHint') }}</p>
      </div>
      <ul class="divide-y divide-line border-y border-line">
        <li v-for="r in OUTFIT_RULES" :key="r">
          <button type="button" role="switch" :aria-checked="ruleOn(r)" class="flex w-full items-start justify-between gap-6 py-4 text-left" @click="toggleRule(r)">
            <span class="space-y-1">
              <span class="block" :class="!ruleOn(r) && 'text-mute'">{{ $t(`outfitRules.${r}.name`) }}</span>
              <span class="block text-mute">{{ $t(`outfitRules.${r}.what`) }}</span>
            </span>
            <span class="label shrink-0 pt-0.5 underline-offset-[5px]" :class="ruleOn(r) ? 'underline' : 'text-mute'">{{ ruleOn(r) ? $t('settings.ruleOn') : $t('settings.ruleOff') }}</span>
          </button>
        </li>
      </ul>
      <div class="space-y-3 pt-4">
        <h3 class="label">{{ $t('settings.pairs') }}</h3>
        <p class="text-mute">{{ $t('settings.pairsHint') }}</p>
        <ul v-if="settings.colourPairs.length" class="divide-y divide-line border-y border-line">
          <li v-for="p in settings.colourPairs" :key="`${p.a}-${p.b}`" class="flex min-h-11 items-center justify-between gap-4">
            <span>{{ pairText(p) }}</span>
            <button type="button" class="flex size-11 items-center justify-end text-mute hover:text-ink" :aria-label="$t('settings.removePair', { pair: pairText(p) })" @click="removePair(p)">
              <X class="size-4" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
          <PickMenu v-model="newKind" :label="$t('settings.pairKindLabel')" :groups="kindGroups" />
          <PickMenu v-model="newA" :label="$t('settings.colourA')" :groups="colourGroups" />
          <span class="label text-mute">{{ $t('settings.with') }}</span>
          <PickMenu v-model="newB" :label="$t('settings.colourB')" :groups="colourGroups" />
          <button type="button" class="btn ml-auto" :disabled="!newKind || !newA || !newB" @click="addPair">{{ $t('common.add') }}</button>
        </div>
      </div>
    </section>
    <div class="border-t border-line pt-8">
      <ChipGroup v-model="language" :options="languages" :label="$t('settings.language')" />
    </div>
    <p v-if="saved" class="label text-mute" role="status">{{ $t('common.saved') }}</p>
    <p v-if="error" class="text-alert" role="alert">{{ error }}</p>
  </section>
</template>
