<script setup lang="ts">
import { ArrowLeft, Plus, RefreshCw, X } from '@lucide/vue'
import type { ProposalDTO } from '~~/shared/types'
import { outfitRule } from '~~/shared/outfit/score'
import type { OutfitGarment } from '~~/shared/outfit/generate'
import { STYLES, STYLE_LABELS, SEASONS, SEASON_LABELS, SLOT_LABELS, type Style, type Season, type Slot } from '~~/shared/domain'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/outfit/occasione' })

useHead({ title: 'Cosa mi metto · Armadio' })

// Italy: June–September hot, December–February cold, the rest in between.
function seasonOfMonth(m = new Date().getMonth() + 1): Season {
  if (m >= 6 && m <= 9) return 'hot'
  if (m === 12 || m <= 2) return 'cold'
  return 'mild'
}

// Read on setup, so the first request already uses the saved style.
const savedStyle = useStoredRef<Style>('armadio:style', 'streetwear', v => STYLES.find(s => s === currentId(v)))
const style = ref<Style[]>([savedStyle.value])
const season = ref<Season[]>([seasonOfMonth()])
watch(style, ([s]) => { if (s) savedStyle.value = s })
const occasion = () => ({ style: style.value[0]!, season: season.value[0]! })

const { pinned, result, busy, selected, swapNote, savedKeys, more, keep, unpin, swap, save, isSelected, toggleSelected } = useOutfitProposals(occasion)
const pinning = ref<Slot | null>(null)

const styleOptions = STYLES.map(value => ({ value, label: STYLE_LABELS[value] }))
const seasonOptions = SEASONS.map(value => ({ value, label: SEASON_LABELS[value] }))
const { settings } = useSettings()
const PIN_SLOTS = computed<Slot[]>(() => ['top', 'layer', 'outerwear', 'bottom', ...(settings.value.gender === 'men' ? [] : ['dress' as const]), 'feet', 'head', 'accessories'])

const changeLink = (p: ProposalDTO) =>
  ({ path: '/outfit/nuovo', query: { items: p.garments.map(g => g.id).join(','), from: 'generated', ...occasion() } })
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
          <button v-for="g in pinned" :key="g.id" type="button" class="relative" :aria-label="`Togli ${g.typeLabel}`" @click="unpin(g.id)">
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
              @click="toggleSelected(p, g)"
            >
              <GarmentImage :garment="g" thumb class="h-14 w-11" :class="isSelected(p, g) ? 'outline outline-1 outline-ink' : ''" />
            </button>
          </div>
          <div v-if="selected?.key === p.key" class="flex gap-4 px-2">
            <button class="link" :disabled="busy" @click="keep(selected.garment)">Tienilo</button>
            <button class="link" :disabled="busy" @click="swap(p, selected.garment)">Cambia solo questo</button>
          </div>
          <p v-else class="label truncate px-2 text-mute">{{ p.garments.map(g => g.typeLabel).join(' · ') }}</p>
          <div class="flex justify-between px-2">
            <button class="link" :disabled="savedKeys.includes(p.key)" @click="save(p)">{{ savedKeys.includes(p.key) ? 'Salvato' : 'Salva' }}</button>
            <NuxtLink :to="changeLink(p)" class="link">Modifica</NuxtLink>
          </div>
        </article>
      </div>
      <button v-if="result.proposals.length" class="btn w-full sm:w-auto" :disabled="busy" @click="more">
        <RefreshCw class="size-3.5" :class="busy && 'animate-spin'" aria-hidden="true" />Altre proposte
      </button>
    </template>
    <SlotPicker v-if="pinning" :garment-slot="pinning" :selected="pinned.map(g => g.id)" @pick="keep" @close="pinning = null" />
  </section>
</template>
