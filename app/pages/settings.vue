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
// One row per setting: what it is on the left, the controls on the right (stacked on the phone).
const row = 'grid gap-x-16 gap-y-5 border-t border-line py-8 md:grid-cols-[17rem_minmax(0,1fr)]'

// Every choice saves at once; the confirmation shows near the thumb, then goes.
const saved = ref(false)
const error = ref('')
let savedTimer: ReturnType<typeof setTimeout> | undefined
async function store(next: Partial<Settings>) {
  error.value = ''
  saved.value = false
  clearTimeout(savedTimer)
  try {
    await save(next)
    saved.value = true
    savedTimer = setTimeout(() => (saved.value = false), 1800)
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
const pairColours = (p: ColourPair) => t('settings.pairColours', { a: t(`families.${p.a}`), b: t(`families.${p.b}`).toLocaleLowerCase(locale.value) })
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
onBeforeUnmount(() => { clearTimeout(timer); clearTimeout(savedTimer) })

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
  <section>
    <NuxtLink to="/" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.wardrobe') }}</NuxtLink>
    <h1 class="title pb-8 pt-6">{{ $t('settings.title') }}</h1>

    <section :class="row" aria-labelledby="set-categories">
      <div class="space-y-2">
        <h2 id="set-categories" class="label">{{ $t('settings.categories') }}</h2>
        <p class="text-mute">{{ $t('settings.categoriesHint') }}</p>
      </div>
      <ChipGroup v-model="gender" :options="options" :label="$t('settings.categories')" hide-label class="-mt-3" />
    </section>

    <section :class="row" aria-labelledby="set-ai">
      <div class="space-y-2">
        <h2 id="set-ai" class="label">{{ $t('settings.ai') }}</h2>
        <p class="text-mute">{{ $t('settings.aiHint') }}</p>
        <p class="text-mute">{{ $t('settings.aiPrivacy') }}</p>
      </div>
      <div class="space-y-4">
        <ChipGroup v-model="ai" :options="aiOptions" :label="$t('settings.ai')" hide-label class="-mt-3" />
        <template v-if="settings.ai">
          <p class="label flex min-h-4 items-center gap-1.5" role="status">
            <Loader2 v-if="working" class="size-3 animate-spin" aria-hidden="true" />{{ modelLine }}
          </p>
          <button type="button" class="btn" :disabled="describing" @click="describeWardrobe">{{ describing ? $t('settings.describing') : $t('settings.describe') }}</button>
          <p v-if="described" class="text-mute" role="status">{{ described }}</p>
        </template>
      </div>
    </section>

    <section :class="row" aria-labelledby="set-rules">
      <div class="space-y-2">
        <h2 id="set-rules" class="label">{{ $t('settings.rules') }}</h2>
        <p class="text-mute">{{ $t('settings.rulesHint') }}</p>
      </div>
      <ul class="-mt-4 divide-y divide-line">
        <li v-for="r in OUTFIT_RULES" :key="r">
          <button type="button" role="switch" :aria-checked="ruleOn(r)" class="group flex w-full items-start justify-between gap-8 py-4 text-left" @click="toggleRule(r)">
            <span class="max-w-[60ch] space-y-1">
              <span class="block transition-colors" :class="!ruleOn(r) && 'text-mute'">{{ $t(`outfitRules.${r}.name`) }}</span>
              <span class="block text-mute">{{ $t(`outfitRules.${r}.what`) }}</span>
            </span>
            <!-- Both states named, the current one underlined: the same choice-of-words as the AI switch above. -->
            <span class="label flex shrink-0 gap-4 pt-0.5 underline-offset-[6px]" aria-hidden="true">
              <span :class="ruleOn(r) ? 'text-mute group-hover:text-ink' : 'underline'">{{ $t('settings.ruleOff') }}</span>
              <span :class="ruleOn(r) ? 'underline' : 'text-mute group-hover:text-ink'">{{ $t('settings.ruleOn') }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <section :class="row" aria-labelledby="set-pairs">
      <div class="space-y-2">
        <h2 id="set-pairs" class="label">{{ $t('settings.pairs') }}</h2>
        <p class="text-mute">{{ $t('settings.pairsHint') }}</p>
      </div>
      <div class="space-y-4">
        <ul v-if="settings.colourPairs.length" class="-mt-3 divide-y divide-line border-b border-line">
          <li v-for="p in settings.colourPairs" :key="`${p.a}-${p.b}`" class="flex min-h-11 items-center justify-between gap-4">
            <span class="flex items-center gap-3">
              <span class="label w-24 shrink-0" :class="p.kind === 'never' ? 'text-ink' : 'text-mute'">{{ $t(`settings.pairKind.${p.kind}`) }}</span>
              <span>{{ pairColours(p) }}</span>
            </span>
            <button type="button" class="flex size-11 items-center justify-end text-mute hover:text-ink" :aria-label="$t('settings.removePair', { pair: pairText(p) })" @click="removePair(p)">
              <X class="size-4" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p v-else class="-mt-1 text-mute">{{ $t('settings.noPairs') }}</p>
        <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
          <PickMenu v-model="newKind" :label="$t('settings.pairKindLabel')" :groups="kindGroups" />
          <PickMenu v-model="newA" :label="$t('settings.colourA')" :groups="colourGroups" />
          <span class="label text-mute">{{ $t('settings.with') }}</span>
          <PickMenu v-model="newB" :label="$t('settings.colourB')" :groups="colourGroups" />
          <button type="button" class="btn max-sm:w-full sm:ml-auto" :disabled="!newKind || !newA || !newB" @click="addPair">{{ $t('common.add') }}</button>
        </div>
      </div>
    </section>

    <section :class="row" aria-labelledby="set-language">
      <div class="space-y-2">
        <h2 id="set-language" class="label">{{ $t('settings.language') }}</h2>
      </div>
      <ChipGroup v-model="language" :options="languages" :label="$t('settings.language')" hide-label class="-mt-3" />
    </section>

    <!-- Above the phone's bottom bar, near where the owner just tapped. -->
    <div class="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex justify-center md:bottom-8" aria-live="polite">
      <p v-if="saved" class="label bg-ink px-4 py-3 text-paper">{{ $t('common.saved') }}</p>
      <p v-else-if="error" class="pointer-events-auto border border-alert bg-paper px-4 py-3 text-alert" role="alert">{{ error }}</p>
    </div>
  </section>
</template>

