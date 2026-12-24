<script setup lang="ts">
import { ArrowLeft, Plus, RefreshCw, X } from '@lucide/vue'
import type { GarmentDTO } from '~~/server/utils/garments'
import { outfitRule } from '~~/shared/outfit/score'
import { clashes } from '~~/shared/outfit/validate'
import type { OutfitGarment } from '~~/shared/outfit/generate'
import { FORMALITIES, FORMALITY_LABELS, SEASONS, SEASON_LABELS, SLOT_LABELS, type Formality, type Season, type Slot } from '~~/shared/domain'

useHead({ title: 'Per un’occasione · Armadio' })
type Result = { missing: Slot[], proposals: { key: string, score: number, garments: GarmentDTO[] }[] }

const formality = ref<Formality[]>([])
const season = ref<Season[]>([])
const pinned = ref<GarmentDTO[]>([])
const result = ref<Result | null>(null)
const shown = ref<string[]>([])
const busy = ref(false)
const savedKeys = ref<string[]>([])
const pinning = ref<Slot | null>(null)

const formalityOptions = FORMALITIES.map(value => ({ value, label: FORMALITY_LABELS[value] }))
const seasonOptions = SEASONS.map(value => ({ value, label: SEASON_LABELS[value] }))
const ready = computed(() => formality.value.length === 1 && season.value.length === 1)
const { settings } = useSettings()
const PIN_SLOTS = computed<Slot[]>(() => ['sopra_base', 'sopra_strato', 'capospalla', 'sotto', ...(settings.value.gender === 'uomo' ? [] : ['intero' as const]), 'piedi', 'testa', 'accessori'])

async function run(more = false) {
  if (!ready.value) return
  if (!more) shown.value = []
  busy.value = true
  try {
    result.value = await $fetch<Result>('/api/outfits/generate', {
      method: 'POST',
      body: { formality: formality.value[0], season: season.value[0], pinned: pinned.value.map(g => g.id), exclude: shown.value }
    })
    shown.value.push(...result.value.proposals.map(p => p.key))
  } finally {
    busy.value = false
  }
}
watch([formality, season, pinned], () => run(), { deep: true })

async function save(p: Result['proposals'][number]) {
  await $fetch('/api/outfits', {
    method: 'POST',
    body: { origin: 'generated', formality: formality.value[0], season: season.value[0], items: p.garments.map(g => ({ slot: g.slot, garmentId: g.id })) }
  })
  savedKeys.value.push(p.key)
}
const changeLink = (p: Result['proposals'][number]) =>
  ({ path: '/outfit/nuovo', query: { items: p.garments.map(g => g.id).join(','), from: 'generated', formality: formality.value[0], season: season.value[0] } })

function pin(g: GarmentDTO) {
  pinned.value = g.slot === 'accessori' ? [...pinned.value.filter(x => x.id !== g.id), g] : [...pinned.value.filter(x => x.slot !== g.slot && !clashes(x.slot!, g.slot!)), g]
}
const missingText = computed(() => result.value?.missing.map(s => SLOT_LABELS[s]).join(', '))
</script>

<template>
  <section class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />Outfit</NuxtLink>
    <h1 class="title">Cosa mi metto</h1>

    <div class="grid gap-4 md:grid-cols-[auto_auto_1fr] md:gap-12">
      <ChipGroup v-model="formality" :options="formalityOptions" label="Formalità" />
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

    <p v-if="!ready" class="label py-16 text-center text-mute">Scegli formalità e stagione</p>
    <div v-else-if="result?.missing.length" class="space-y-4 border-l border-ink pl-4">
      <p>Nessun capo per {{ missingText }} adatto a {{ FORMALITY_LABELS[formality[0]!] }} · {{ SEASON_LABELS[season[0]!] }}.</p>
      <p class="text-mute">Prova un’altra stagione o formalità, oppure carica i capi che mancano.</p>
      <NuxtLink to="/carica" class="btn">Carica capi</NuxtLink>
    </div>
    <template v-else-if="result">
      <p v-if="!result.proposals.length" class="label py-16 text-center text-mute">Hai visto tutte le combinazioni</p>
      <p v-else class="label text-mute">{{ result.proposals.length }} proposte<span class="md:hidden"> · scorri</span></p>
      <div class="-mx-4 flex snap-x snap-mandatory gap-0.5 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0 xl:grid-cols-4">
        <article v-for="(p, i) in result.proposals" :key="p.key" class="w-[82%] shrink-0 snap-center md:w-auto">
          <div class="relative">
            <OutfitStack :garments="p.garments" />
            <span class="label absolute right-3 top-3 text-mute">{{ i + 1 }} / {{ result.proposals.length }}</span>
          </div>
          <p class="label px-2 pt-2">{{ outfitRule(p.garments as unknown as OutfitGarment[]) }}</p>
          <p class="label truncate px-2 text-mute">{{ p.garments.map(g => g.typeLabel).join(' · ') }}</p>
          <div class="flex justify-between px-2">
            <button class="link" :disabled="savedKeys.includes(p.key)" @click="save(p)">{{ savedKeys.includes(p.key) ? 'Salvato' : 'Salva' }}</button>
            <NuxtLink :to="changeLink(p)" class="link">Cambia capo</NuxtLink>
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
