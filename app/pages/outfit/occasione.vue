<script setup lang="ts">
import { ArrowLeft, Plus, RefreshCw, X } from '@lucide/vue'
import type { GarmentDTO } from '~~/server/utils/garments'
import { outfitRule } from '~~/shared/outfit/score'
import { clashes } from '~~/shared/outfit/validate'
import type { OutfitGarment } from '~~/shared/outfit/generate'
import { STYLES, STYLE_LABELS, SEASONS, SEASON_LABELS, SLOT_LABELS, type Style, type Season, type Slot } from '~~/shared/domain'

useHead({ title: 'Cosa mi metto · Armadio' })
type Proposal = { key: string, score: number, garments: GarmentDTO[] }
type Result = { missing: Slot[], proposals: Proposal[] }

const STYLE_KEY = 'armadio:style'
// Italy: June–September hot, December–February cold, the rest in between.
function seasonOfMonth(m = new Date().getMonth() + 1): Season {
  if (m >= 6 && m <= 9) return 'caldo'
  if (m === 12 || m <= 2) return 'freddo'
  return 'mezza'
}

// SPA only (ssr: false), so localStorage is there on setup: the first request already uses the saved style.
const savedStyle = localStorage.getItem(STYLE_KEY) as Style | null
const style = ref<Style[]>([savedStyle && STYLES.includes(savedStyle) ? savedStyle : 'streetwear'])
const season = ref<Season[]>([seasonOfMonth()])
const pinned = ref<GarmentDTO[]>([])
const result = ref<Result | null>(null)
const shown = ref<string[]>([])
const busy = ref(false)
const savedKeys = ref<string[]>([])
const pinning = ref<Slot | null>(null)
// The garment tapped in a proposal: its actions show under that proposal.
const selected = ref<{ key: string, id: string } | null>(null)
const swapNote = ref<string | null>(null)

watch(style, ([s]) => { if (s) localStorage.setItem(STYLE_KEY, s) })

const styleOptions = STYLES.map(value => ({ value, label: STYLE_LABELS[value] }))
const seasonOptions = SEASONS.map(value => ({ value, label: SEASON_LABELS[value] }))
const { settings } = useSettings()
const PIN_SLOTS = computed<Slot[]>(() => ['sopra_base', 'sopra_strato', 'capospalla', 'sotto', ...(settings.value.gender === 'uomo' ? [] : ['intero' as const]), 'piedi', 'testa', 'accessori'])

const request = (extra: { exclude?: string[], keep?: string[], avoid?: string[], swapSlot?: Slot } = {}) =>
  $fetch<Result>('/api/outfits/generate', { method: 'POST', body: { style: style.value[0], season: season.value[0], pinned: pinned.value.map(g => g.id), ...extra } })

let runs = 0
async function run(more = false) {
  if (!more) shown.value = []
  selected.value = null
  swapNote.value = null
  busy.value = true
  const ticket = ++runs
  try {
    const r = await request({ exclude: shown.value })
    if (ticket !== runs) return // a newer tap on the chips already asked again
    result.value = r
    shown.value.push(...r.proposals.map(p => p.key))
  } finally {
    busy.value = false
  }
}
watch([style, season, pinned], () => run(), { deep: true, immediate: true })

async function save(p: Proposal) {
  await $fetch('/api/outfits', {
    method: 'POST',
    body: { origin: 'generated', style: style.value[0], season: season.value[0], items: p.garments.map(g => ({ slot: g.slot, garmentId: g.id })) }
  })
  savedKeys.value.push(p.key)
}
const changeLink = (p: Proposal) =>
  ({ path: '/outfit/nuovo', query: { items: p.garments.map(g => g.id).join(','), from: 'generated', style: style.value[0], season: season.value[0] } })

function pin(g: GarmentDTO) {
  pinned.value = g.slot === 'accessori' ? [...pinned.value.filter(x => x.id !== g.id), g] : [...pinned.value.filter(x => x.slot !== g.slot && !clashes(x.slot!, g.slot!)), g]
}

// "Cambia solo questo": the rest of the outfit stays, the generator picks another garment for that place.
async function swap(p: Proposal, g: GarmentDTO) {
  swapNote.value = null
  busy.value = true
  try {
    const keep = p.garments.filter(x => x.id !== g.id).map(x => x.id)
    const r = await request({ keep, avoid: [g.id], swapSlot: g.slot! })
    // Never the same outfit as another card already on screen.
    const onScreen = new Set(result.value?.proposals.map(x => x.key))
    const next = r.proposals.find(x => !onScreen.has(x.key))
    if (!next || !result.value) {
      swapNote.value = `Nessun’altra scelta per ${SLOT_LABELS[g.slot!].toLowerCase()} con questo stile e questa stagione`
      return
    }
    result.value.proposals = result.value.proposals.map(x => x.key === p.key ? next : x)
    shown.value.push(next.key)
    selected.value = null
  } finally {
    busy.value = false
  }
}
const isSelected = (p: Proposal, g: GarmentDTO) => selected.value?.key === p.key && selected.value.id === g.id
const missingText = computed(() => result.value?.missing.map(s => SLOT_LABELS[s]).join(', '))
</script>

<template>
  <section class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />Outfit</NuxtLink>
    <h1 class="title">Cosa mi metto</h1>

    <div class="grid gap-4 md:grid-cols-[auto_auto_1fr] md:gap-12">
      <ChipGroup v-model="style" :options="styleOptions" label="Stile" />
      <ChipGroup v-model="season" :options="seasonOptions" label="Stagione" />
      <div>
        <p class="label pb-2 text-mute">Parti da un capo</p>
        <div class="flex flex-wrap items-center gap-0.5">
          <button v-for="g in pinned" :key="g.id" type="button" class="relative" :aria-label="`Togli ${g.typeLabel}`" @click="pinned = pinned.filter(x => x.id !== g.id)">
            <GarmentImage :garment="g" thumb class="h-14 w-11" />
            <X class="absolute right-0 top-0 size-4 bg-paper/80 p-0.5" aria-hidden="true" />
          </button>
          <label class="label relative flex h-11 cursor-pointer items-center gap-1 px-2">
            <Plus class="size-3.5" aria-hidden="true" />Fissa
            <select class="absolute inset-0 cursor-pointer opacity-0" :value="''" aria-label="Fissa un capo" @change="pinning = (($event.target as HTMLSelectElement).value as Slot) || null; ($event.target as HTMLSelectElement).value = ''">
              <option value="">Fissa un capo…</option>
              <option v-for="s in PIN_SLOTS" :key="s" :value="s">{{ SLOT_LABELS[s] }}</option>
            </select>
          </label>
        </div>
      </div>
    </div>

    <div v-if="result?.missing.length" class="space-y-4 border-l border-ink pl-4">
      <p>Nessun capo per {{ missingText }} adatto a {{ STYLE_LABELS[style[0]!] }} · {{ SEASON_LABELS[season[0]!] }}.</p>
      <p class="text-mute">Prova un altro stile o un’altra stagione, oppure carica i capi che mancano.</p>
      <NuxtLink to="/carica" class="btn">Carica capi</NuxtLink>
    </div>
    <template v-else-if="result">
      <p v-if="!result.proposals.length" class="label py-16 text-center text-mute">Hai visto tutte le combinazioni</p>
      <p v-else class="label text-mute">{{ result.proposals.length }} proposte · tocca un capo per tenerlo o cambiarlo</p>
      <p v-if="swapNote" class="text-mute" role="status">{{ swapNote }}</p>
      <div class="-mx-4 flex snap-x snap-mandatory gap-0.5 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0 xl:grid-cols-4">
        <article v-for="(p, i) in result.proposals" :key="p.key" class="w-[82%] shrink-0 snap-center md:w-auto">
          <div class="relative">
            <OutfitStack :garments="p.garments" />
            <span class="label absolute right-3 top-3 text-mute">{{ i + 1 }} / {{ result.proposals.length }}</span>
          </div>
          <p class="label px-2 pt-2">{{ outfitRule(p.garments as unknown as OutfitGarment[]) }}</p>
          <div class="flex flex-wrap gap-0.5 px-2 pt-2" role="group" :aria-label="`Capi della proposta ${i + 1}`">
            <button
              v-for="g in p.garments" :key="g.id" type="button" class="shrink-0" :aria-pressed="isSelected(p, g)" :aria-label="g.typeLabel ?? 'Capo'"
              @click="selected = isSelected(p, g) ? null : { key: p.key, id: g.id }"
            >
              <GarmentImage :garment="g" thumb class="h-14 w-11" :class="isSelected(p, g) ? 'outline outline-1 outline-ink' : ''" />
            </button>
          </div>
          <div v-if="selected?.key === p.key" class="flex gap-4 px-2">
            <button class="link" :disabled="busy" @click="pin(p.garments.find(g => g.id === selected!.id)!)">Tienilo</button>
            <button class="link" :disabled="busy" @click="swap(p, p.garments.find(g => g.id === selected!.id)!)">Cambia solo questo</button>
          </div>
          <p v-else class="label truncate px-2 text-mute">{{ p.garments.map(g => g.typeLabel).join(' · ') }}</p>
          <div class="flex justify-between px-2">
            <button class="link" :disabled="savedKeys.includes(p.key)" @click="save(p)">{{ savedKeys.includes(p.key) ? 'Salvato' : 'Salva' }}</button>
            <NuxtLink :to="changeLink(p)" class="link">Modifica</NuxtLink>
          </div>
        </article>
      </div>
      <button v-if="result.proposals.length" class="btn w-full sm:w-auto" :disabled="busy" @click="run(true)">
        <RefreshCw class="size-3.5" :class="busy && 'animate-spin'" aria-hidden="true" />Altre proposte
      </button>
    </template>
    <SlotPicker v-if="pinning" :slot="pinning" :selected="pinned.map(g => g.id)" @pick="pin" @close="pinning = null" />
  </section>
</template>
