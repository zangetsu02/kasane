<script setup lang="ts">
import { ArrowLeft, Loader2, Plus, RefreshCw, X } from '@lucide/vue'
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
const swapping = ref<string | null>(null) // key of the card being changed
const error = ref<{ message: string, retry: () => void } | null>(null)

watch(style, ([s]) => { if (s) localStorage.setItem(STYLE_KEY, s) })

const styleOptions = STYLES.map(value => ({ value, label: STYLE_LABELS[value] }))
const seasonOptions = SEASONS.map(value => ({ value, label: SEASON_LABELS[value] }))
const { settings } = useSettings()
const PIN_SLOTS = computed<Slot[]>(() => ['sopra_base', 'sopra_strato', 'capospalla', 'sotto', ...(settings.value.gender === 'uomo' ? [] : ['intero' as const]), 'piedi', 'testa', 'accessori'])

const request = (extra: { exclude?: string[], keep?: string[], avoid?: string[], swapSlot?: Slot } = {}) =>
  $fetch<Result>('/api/outfits/generate', { method: 'POST', body: { style: style.value[0], season: season.value[0], pinned: pinned.value.map(g => g.id), ...extra } })

// The message of a failed request, with the action that tries it again.
function fail(message: string, retry: () => void) {
  error.value = { message, retry }
}

let runs = 0
// hold: a card that stays where it is ("Tienilo"), the others are proposed again around it.
async function run(more = false, hold?: Proposal) {
  if (!more) shown.value = []
  selected.value = null
  swapNote.value = null
  error.value = null
  busy.value = true
  const ticket = ++runs
  try {
    const r = await request({ exclude: hold ? [hold.key] : shown.value })
    if (ticket !== runs) return // a newer tap on the chips already asked again
    if (hold && result.value) {
      const at = Math.max(0, result.value.proposals.findIndex(x => x.key === hold.key))
      const others = r.proposals.filter(x => x.key !== hold.key).slice(0, Math.max(0, r.proposals.length - 1))
      others.splice(at, 0, hold)
      r.proposals = others
    }
    result.value = r
    shown.value.push(...r.proposals.map(p => p.key))
  } catch {
    if (ticket === runs) fail('Non sono riuscito a preparare le proposte.', () => run(more, hold))
  } finally {
    if (ticket === runs) busy.value = false
  }
}
// "Tienilo" changes the pins itself and keeps its card: the watcher must not start over.
let holding: Proposal | undefined
watch([style, season, pinned], () => { const hold = holding; holding = undefined; run(false, hold) }, { deep: true, immediate: true })

async function save(p: Proposal) {
  error.value = null
  try {
    await $fetch('/api/outfits', {
      method: 'POST',
      body: { origin: 'generated', style: style.value[0], season: season.value[0], items: p.garments.map(g => ({ slot: g.slot, garmentId: g.id })) }
    })
    savedKeys.value.push(p.key)
  } catch {
    fail('Non sono riuscito a salvare l’outfit.', () => save(p))
  }
}
const changeLink = (p: Proposal) =>
  ({ path: '/outfit/nuovo', query: { items: p.garments.map(g => g.id).join(','), from: 'generated', style: style.value[0], season: season.value[0] } })

function keep(p: Proposal, g: GarmentDTO) {
  holding = p
  pin(g)
}
function pin(g: GarmentDTO) {
  pinned.value = g.slot === 'accessori' ? [...pinned.value.filter(x => x.id !== g.id), g] : [...pinned.value.filter(x => x.slot !== g.slot && !clashes(x.slot!, g.slot!)), g]
}

// "Cambia solo questo": the rest of the outfit stays, the generator picks another garment for that place.
async function swap(p: Proposal, g: GarmentDTO) {
  swapNote.value = null
  error.value = null
  swapping.value = p.key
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
  } catch {
    fail('Non sono riuscito a cambiare il capo.', () => swap(p, g))
  } finally {
    swapping.value = null
    busy.value = false
  }
}
const selectedIn = (p: Proposal) => selected.value?.key === p.key ? p.garments.find(g => g.id === selected.value!.id) ?? null : null
const toggleSelect = (p: Proposal, id: string) => (selected.value = selected.value?.key === p.key && selected.value.id === id ? null : { key: p.key, id })

// What is missing, said the way a person would: "un capo sopra e delle scarpe".
const SLOT_NEEDS: Record<Slot, string> = {
  sopra_base: 'un capo sopra', sopra_strato: 'un secondo strato', capospalla: 'una giacca o un cappotto', sotto: 'un capo sotto',
  intero: 'un vestito o una tuta', piedi: 'delle scarpe', testa: 'un cappello', accessori: 'un accessorio'
}
const missingText = computed(() => {
  const needs = (result.value?.missing ?? []).map(s => SLOT_NEEDS[s])
  return needs.length > 1 ? `${needs.slice(0, -1).join(', ')} e ${needs.at(-1)}` : needs[0] ?? ''
})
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
          <button v-for="g in pinned" :key="g.id" type="button" class="group relative" :aria-label="`Togli ${g.typeLabel}`" @click="pinned = pinned.filter(x => x.id !== g.id)">
            <GarmentImage :garment="g" thumb class="h-14 w-11" />
            <span class="absolute right-0 top-0 grid size-5 place-items-center bg-ink text-paper group-hover:bg-[#333]"><X class="size-3" aria-hidden="true" /></span>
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

    <div v-if="error" class="flex flex-wrap items-center gap-x-6 gap-y-2 bg-[#fbeeed] px-4 py-3 text-alert" role="alert">
      <p>{{ error.message }}</p>
      <button type="button" class="link text-alert" @click="error.retry()">Riprova</button>
    </div>

    <!-- First load: the shape of the proposals, so the page never looks empty. -->
    <div v-if="busy && !result" class="-mx-4 flex gap-0.5 overflow-hidden px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0 xl:grid-cols-4" aria-busy="true" aria-label="Preparo le proposte">
      <div v-for="n in 4" :key="n" class="aspect-[3/4] w-[82%] shrink-0 animate-pulse bg-ground md:w-auto" :class="n === 4 && 'max-xl:hidden'" />
    </div>

    <div v-else-if="result?.missing.length" class="space-y-4">
      <p class="text-base">Per {{ STYLE_LABELS[style[0]!] }} · {{ SEASON_LABELS[season[0]!] }} ti {{ result.missing.length > 1 || missingText.startsWith('delle') ? 'mancano' : 'manca' }} {{ missingText }}.</p>
      <p class="max-w-[60ch] text-mute">Spesso il capo ce l’hai già: apri l’armadio e aggiungi lo stile {{ STYLE_LABELS[style[0]!] }} ai capi adatti. Oppure prova un altro stile.</p>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
        <NuxtLink to="/" class="btn btn-primary">Apri l’armadio</NuxtLink>
        <NuxtLink to="/carica" class="link justify-center">Carica capi nuovi</NuxtLink>
      </div>
    </div>

    <template v-else-if="result">
      <p v-if="!result.proposals.length" class="label py-16 text-center text-mute">Hai visto tutte le combinazioni</p>
      <p v-else class="label text-mute">{{ result.proposals.length }} proposte · tocca un capo per tenerlo o cambiarlo</p>
      <p v-if="swapNote" class="text-mute" role="status">{{ swapNote }}</p>
      <div
        class="-mx-4 flex snap-x snap-mandatory gap-0.5 overflow-x-auto px-4 transition-opacity md:mx-0 md:grid md:grid-cols-3 md:px-0 xl:grid-cols-4"
        :class="busy && !swapping && 'opacity-50'" :aria-busy="busy"
      >
        <article v-for="(p, i) in result.proposals" :key="p.key" class="w-[82%] shrink-0 snap-center md:w-auto" :aria-label="`Proposta ${i + 1} di ${result.proposals.length}`">
          <div class="relative">
            <OutfitStack :garments="p.garments" selectable :selected-id="selectedIn(p)?.id" @select="id => toggleSelect(p, id)" />
            <span class="label pointer-events-none absolute right-3 top-3 text-mute">{{ i + 1 }} / {{ result.proposals.length }}</span>
            <div v-if="swapping === p.key" class="absolute inset-0 grid place-items-center bg-paper/60" role="status" aria-label="Cambio il capo">
              <Loader2 class="size-5 animate-spin stroke-[1.25]" aria-hidden="true" />
            </div>
          </div>
          <div class="flex min-h-11 items-center px-2">
            <p class="label truncate">{{ selectedIn(p)?.name || selectedIn(p)?.typeLabel || outfitRule(p.garments as unknown as OutfitGarment[]) }}</p>
          </div>
          <div v-if="selectedIn(p)" class="flex gap-6 px-2">
            <button type="button" class="link" :disabled="busy" @click="keep(p, selectedIn(p)!)">Tienilo</button>
            <button type="button" class="link" :disabled="busy" @click="swap(p, selectedIn(p)!)">Cambia solo questo</button>
            <button type="button" class="link ml-auto text-mute" @click="selected = null">Annulla</button>
          </div>
          <div v-else class="flex items-center gap-6 px-2">
            <button type="button" class="btn flex-1" :disabled="savedKeys.includes(p.key)" @click="save(p)">{{ savedKeys.includes(p.key) ? 'Salvato' : 'Salva' }}</button>
            <NuxtLink :to="changeLink(p)" class="link">Modifica</NuxtLink>
          </div>
          <NuxtLink v-if="savedKeys.includes(p.key)" to="/outfit" class="link px-2 text-mute">Vedi nei tuoi outfit</NuxtLink>
        </article>
      </div>
      <button v-if="result.proposals.length" class="btn w-full sm:w-auto" :disabled="busy" @click="run(true)">
        <RefreshCw class="size-3.5" :class="busy && 'animate-spin'" aria-hidden="true" />Altre proposte
      </button>
    </template>
    <SlotPicker v-if="pinning" :slot="pinning" :selected="pinned.map(g => g.id)" @pick="pin" @close="pinning = null" />
  </section>
</template>
