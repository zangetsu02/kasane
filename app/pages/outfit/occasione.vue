<script setup lang="ts">
import { Pin, RefreshCw } from '@lucide/vue'
import type { GarmentDTO } from '~~/server/utils/garments'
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
const PIN_SLOTS: Slot[] = ['sopra_base', 'sopra_strato', 'capospalla', 'sotto', 'piedi', 'testa', 'accessori']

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
  pinned.value = g.slot === 'accessori' ? [...pinned.value.filter(x => x.id !== g.id), g] : [...pinned.value.filter(x => x.slot !== g.slot), g]
}
const missingText = computed(() => result.value?.missing.map(s => SLOT_LABELS[s]).join(', '))
</script>

<template>
  <section class="space-y-5">
    <NuxtLink to="/outfit" class="text-sm text-stone-500">← Outfit</NuxtLink>
    <h1 class="text-2xl font-semibold">Cosa mi metto?</h1>

    <div class="space-y-4">
      <ChipGroup v-model="formality" :options="formalityOptions" label="Formalità" />
      <ChipGroup v-model="season" :options="seasonOptions" label="Stagione" />
      <div>
        <p class="mb-1.5 text-sm font-medium">Parti da… <span class="font-normal text-stone-500">(facoltativo)</span></p>
        <div class="flex flex-wrap items-center gap-2">
          <button v-for="g in pinned" :key="g.id" type="button" class="relative" :aria-label="`Togli ${g.typeLabel}`" @click="pinned = pinned.filter(x => x.id !== g.id)">
            <GarmentImage :garment="g" thumb class="size-14" />
            <Pin class="absolute -right-1 -top-1 size-4 rounded-full bg-stone-900 p-0.5 text-white" aria-hidden="true" />
          </button>
          <select class="field !w-auto" :value="''" aria-label="Fissa un capo" @change="pinning = (($event.target as HTMLSelectElement).value as Slot) || null; ($event.target as HTMLSelectElement).value = ''">
            <option value="">+ Fissa un capo</option>
            <option v-for="s in PIN_SLOTS" :key="s" :value="s">{{ SLOT_LABELS[s] }}</option>
          </select>
        </div>
      </div>
    </div>

    <p v-if="!ready" class="py-8 text-center text-stone-500">Scegli formalità e stagione.</p>
    <p v-else-if="result?.missing.length" class="rounded-lg bg-amber-50 p-3 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
      Nessun capo per {{ missingText }} adatto a {{ FORMALITY_LABELS[formality[0]!] }} · {{ SEASON_LABELS[season[0]!] }}.
    </p>
    <template v-else-if="result">
      <p v-if="!result.proposals.length" class="py-8 text-center text-stone-500">Hai visto tutte le combinazioni.</p>
      <div class="grid grid-cols-2 gap-4 md:grid-cols-3">
        <article v-for="p in result.proposals" :key="p.key" class="flex flex-col gap-3 rounded-2xl border border-stone-200 p-3 dark:border-stone-800">
          <OutfitStack :garments="p.garments" compact />
          <div class="mt-auto flex flex-col gap-2">
            <button class="btn btn-primary !py-2" :disabled="savedKeys.includes(p.key)" @click="save(p)">{{ savedKeys.includes(p.key) ? 'Salvato' : 'Salva' }}</button>
            <NuxtLink :to="changeLink(p)" class="btn !py-2">Cambia capo</NuxtLink>
          </div>
        </article>
      </div>
      <button v-if="result.proposals.length" class="btn" :disabled="busy" @click="run(true)">
        <RefreshCw class="size-4" :class="busy && 'animate-spin'" aria-hidden="true" />Altre proposte
      </button>
    </template>
    <SlotPicker v-if="pinning" :slot="pinning" :selected="pinned.map(g => g.id)" @pick="pin" @close="pinning = null" />
  </section>
</template>
