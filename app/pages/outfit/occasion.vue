<script setup lang="ts">
import { ArrowLeft, Loader2, Maximize2, Plus, RefreshCw, X } from '@lucide/vue'
import type { ProposalDTO } from '~~/shared/types'
import { outfitRule } from '~~/shared/outfit/score'
import type { OutfitGarment } from '~~/shared/outfit/generate'
import { STYLES, SEASONS, seasonOfMonth, type Style, type Season, type Slot } from '~~/shared/domain'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/outfit/occasione' })

const { t } = useI18n()
const labels = useLabels()
useHead({ title: () => t('nav.occasion') })

// Read on setup, so the first request already uses the saved style.
const savedStyle = useStoredRef<Style>('armadio:style', 'streetwear', v => STYLES.find(s => s === currentId(v)))
const style = ref<Style[]>([savedStyle.value])
const season = ref<Season[]>([seasonOfMonth()])
watch(style, ([s]) => { if (s) savedStyle.value = s })
const occasion = () => ({ style: style.value[0]!, season: season.value[0]! })

const { pinned, result, busy, selected, swapNote, swapping, error, savedKeys, more, keep, unpin, swap, save, selectedIn, toggleSelected } = useOutfitProposals(occasion)
const pinning = ref<Slot | null>(null)
const viewing = ref<ProposalDTO | null>(null)
// "Solo neutri" would repeat on almost every card: only a rule worth reading is shown.
const ruleOf = (p: ProposalDTO) => { const r = outfitRule(p.garments as unknown as OutfitGarment[]); return r.rule === 'neutrals' && !r.palette ? '' : labels.rule(r) }

// The tapped garment's name while one is chosen, the colour rule otherwise.
const captionOf = (p: ProposalDTO) => { const g = selectedIn(p); return (g && (g.name || labels.typeName(g))) || ruleOf(p) }

const styleOptions = computed(() => STYLES.map(value => ({ value, label: t(`styles.${value}`) })))
const seasonOptions = computed(() => SEASONS.map(value => ({ value, label: t(`seasons.${value}`) })))
const { settings } = useSettings()
const PIN_SLOTS = computed<Slot[]>(() => ['top', 'layer', 'outerwear', 'bottom', ...(settings.value.gender === 'men' ? [] : ['dress' as const]), 'feet', 'head', 'accessories'])

const changeLink = (p: ProposalDTO) =>
  ({ path: '/outfit/nuovo', query: { items: p.garments.map(g => g.id).join(','), from: 'generated', ...occasion() } })
// What is missing, said the way a person would: "a top and shoes".
const missingText = computed(() => {
  const missing = result.value?.missing ?? []
  // Shoes are a plural noun: "ti mancano delle scarpe".
  const count = missing.length > 1 || missing[0] === 'feet' ? 2 : 1
  const occasion = { style: t(`styles.${style.value[0]!}`), season: t(`seasons.${season.value[0]!}`) }
  return t('occasion.missing', { ...occasion, needs: labels.list(missing.map(s => t(`needs.${s}`))) }, count)
})
</script>

<template>
  <section class="space-y-6">
    <NuxtLink to="/outfit" class="link -mt-3"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.outfits') }}</NuxtLink>
    <h1 class="title">{{ $t('nav.occasion') }}</h1>

    <div class="grid gap-4 md:grid-cols-[auto_auto_1fr] md:gap-12">
      <ChipGroup v-model="style" :options="styleOptions" :label="$t('common.style')" />
      <ChipGroup v-model="season" :options="seasonOptions" :label="$t('common.season')" />
      <div>
        <p class="label pb-2 text-mute">{{ $t('occasion.startFrom') }}</p>
        <div class="flex flex-wrap items-center gap-0.5">
          <button v-for="g in pinned" :key="g.id" type="button" class="group relative" :aria-label="$t('common.removeGarment', { type: labels.typeName(g) })" @click="unpin(g.id)">
            <GarmentImage :garment="g" thumb class="h-14 w-11" />
            <span class="absolute right-0 top-0 grid size-5 place-items-center bg-ink text-paper group-hover:bg-[#333]"><X class="size-3" aria-hidden="true" /></span>
          </button>
          <label class="label relative flex h-11 cursor-pointer items-center gap-1 px-2">
            <Plus class="size-3.5" aria-hidden="true" />{{ $t('occasion.pin') }}
            <select class="absolute inset-0 cursor-pointer opacity-0" :value="''" :aria-label="$t('occasion.pinGarment')" @change="pinning = (($event.target as HTMLSelectElement).value as Slot) || null; ($event.target as HTMLSelectElement).value = ''">
              <option value="">{{ $t('occasion.pinPrompt') }}</option>
              <option v-for="s in PIN_SLOTS" :key="s" :value="s">{{ $t(`slots.${s}`) }}</option>
            </select>
          </label>
        </div>
      </div>
    </div>

    <div v-if="error" class="flex flex-wrap items-center gap-x-6 gap-y-2 bg-[#fbeeed] px-4 py-3 text-alert" role="alert">
      <p>{{ error.message }}</p>
      <button type="button" class="link text-alert" @click="error.retry()">{{ $t('common.retry') }}</button>
    </div>

    <!-- First load: the shape of the proposals, so the page never looks empty. -->
    <div v-if="busy && !result" class="-mx-4 flex gap-0.5 overflow-hidden px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0 xl:grid-cols-4" aria-busy="true" :aria-label="$t('occasion.preparing')">
      <div v-for="n in 4" :key="n" class="aspect-[3/4] w-[82%] shrink-0 animate-pulse bg-ground md:w-auto" :class="n === 4 && 'max-xl:hidden'" />
    </div>

    <div v-else-if="result?.missing.length" class="space-y-4">
      <p class="text-base">{{ missingText }}</p>
      <p class="max-w-[60ch] text-mute">{{ $t('occasion.missingHint', { style: $t(`styles.${style[0]!}`) }) }}</p>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
        <NuxtLink to="/" class="btn btn-primary">{{ $t('occasion.openWardrobe') }}</NuxtLink>
        <NuxtLink to="/carica" class="link justify-center">{{ $t('occasion.uploadNew') }}</NuxtLink>
      </div>
    </div>

    <template v-else-if="result">
      <p v-if="!result.proposals.length" class="label py-16 text-center text-mute">{{ $t('occasion.seenAll') }}</p>
      <p v-else class="label text-mute">{{ $t('occasion.count', result.proposals.length) }}</p>
      <p v-if="swapNote" class="text-mute" role="status">{{ swapNote }}</p>
      <div
        class="-mx-4 flex snap-x snap-mandatory gap-0.5 overflow-x-auto px-4 transition-opacity md:mx-0 md:grid md:grid-cols-3 md:px-0 xl:grid-cols-4"
        :class="busy && !swapping && 'opacity-50'" :aria-busy="busy"
      >
        <article v-for="(p, i) in result.proposals" :key="p.key" class="w-[82%] shrink-0 snap-center md:w-auto" :aria-label="$t('occasion.proposalOf', { i: i + 1, n: result.proposals.length })">
          <div class="relative">
            <OutfitStack :garments="p.garments" selectable :selected-id="selectedIn(p)?.id" @select="id => toggleSelected(p, id)" />
            <span class="label pointer-events-none absolute right-3 top-3 z-[70] text-mute">{{ i + 1 }} / {{ result.proposals.length }}</span>
            <button type="button" class="absolute bottom-1 right-1 z-[70] grid size-11 place-items-center text-mute hover:text-ink" :aria-label="$t('occasion.viewLarge', { n: i + 1 })" @click="viewing = p">
              <Maximize2 class="size-4" aria-hidden="true" />
            </button>
            <div v-if="swapping === p.key" class="absolute inset-0 z-[80] grid place-items-center bg-paper/60" role="status" :aria-label="$t('occasion.swapping')">
              <Loader2 class="size-5 animate-spin stroke-[1.25]" aria-hidden="true" />
            </div>
          </div>
          <!-- Always there, empty or not: the buttons below line up across the cards. -->
          <div class="flex min-h-11 items-center px-2">
            <p class="label truncate">{{ captionOf(p) }}</p>
          </div>
          <div v-if="selected && selectedIn(p)" class="flex gap-6 px-2">
            <button type="button" class="link" :disabled="busy" @click="keep(selected.garment, p)">{{ $t('occasion.keep') }}</button>
            <button type="button" class="link" :disabled="busy" @click="swap(p, selected.garment)">{{ $t('occasion.swap') }}</button>
            <button type="button" class="link ml-auto text-mute" @click="selected = null">{{ $t('common.cancel') }}</button>
          </div>
          <div v-else class="flex items-center gap-6 px-2">
            <button type="button" class="btn flex-1" :disabled="savedKeys.includes(p.key)" @click="save(p)">{{ savedKeys.includes(p.key) ? $t('common.saved') : $t('common.save') }}</button>
            <NuxtLink :to="changeLink(p)" class="link">{{ $t('occasion.edit') }}</NuxtLink>
          </div>
          <NuxtLink v-if="savedKeys.includes(p.key)" to="/outfit" class="link px-2 text-mute">{{ $t('occasion.seeSaved') }}</NuxtLink>
        </article>
      </div>
      <button v-if="result.proposals.length" class="btn w-full sm:w-auto" :disabled="busy" @click="more">
        <RefreshCw class="size-3.5" :class="busy && 'animate-spin'" aria-hidden="true" />{{ $t('occasion.more') }}
      </button>
    </template>
    <OutfitViewer v-if="viewing" :garments="viewing.garments" :title="ruleOf(viewing) || $t('occasion.proposal')" @close="viewing = null">
      <button type="button" class="btn btn-primary" :disabled="savedKeys.includes(viewing.key)" @click="save(viewing)">{{ savedKeys.includes(viewing.key) ? $t('common.saved') : $t('common.save') }}</button>
    </OutfitViewer>
    <SlotPicker v-if="pinning" :garment-slot="pinning" :selected="pinned.map(g => g.id)" @pick="keep" @close="pinning = null" />
  </section>
</template>
