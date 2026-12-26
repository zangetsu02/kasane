<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue'
import type { Season, Style } from '~~/shared/domain'
import type { GapDTO, PurchaseDTO, PurchasesResult } from '~~/shared/types'

// Italian URL, like the other pages.
definePageMeta({ path: '/acquisti' })
const { t, locale } = useI18n()
const { category, palette, list } = useLabels()
useHead({ title: () => t('purchases.title') })

// Lazy: the page draws at once and shows its shape while the server tries the purchases.
const { data, status, refresh } = useFetch<PurchasesResult>('/api/purchases', { lazy: true })
// 16.112 rather than 16112: a long bare number reads as a glitch.
const count = (key: string, n: number) => t(key, { n: n.toLocaleString(locale.value) }, n)
const outfits = (n: number) => count('purchases.outfits', n)
// "your 'camo, black and pink'" for the owner's own, the book number for Wada's; two named, the rest counted.
const combinations = (names: string[]) => {
  const [a, b] = names.slice(0, 2).map(n => n.startsWith('Wada') ? n : t('purchases.yours', { name: palette(n) }))
  const rest = names.length - 2
  if (!b) return a
  return rest > 0 ? t('purchases.pairAndMore', { a, b, n: rest }, rest) : t('purchases.pair', { a, b })
}
const what = (p: PurchaseDTO) => t('purchases.what', { type: category(p.typeId, p.typeLabel), colour: t(`families.${p.family}`).toLocaleLowerCase(locale.value) })

// One list, one row per piece: a piece that opens an occasion with no outfit yet comes first, then by outfits gained.
type Piece = PurchaseDTO & { occasions: { style: Style, season: Season }[], with: PurchaseDTO[] }
const pieces = computed<Piece[]>(() => {
  const byKey = new Map<string, Piece>()
  const add = (p: PurchaseDTO, gap?: GapDTO) => {
    const key = `${p.typeId}-${p.family}`
    const piece = byKey.get(key) ?? { ...p, occasions: [], with: [] }
    piece.unlocks = Math.max(piece.unlocks, p.unlocks)
    piece.palettes = [...new Set([...piece.palettes, ...p.palettes])]
    if (!piece.example.length) piece.example = p.example
    if (gap) {
      piece.occasions.push({ style: gap.style, season: gap.season })
      for (const o of gap.items) if (o !== p && !piece.with.some(w => w.typeId === o.typeId)) piece.with.push(o)
    }
    byKey.set(key, piece)
  }
  for (const gap of data.value?.gaps ?? []) for (const p of gap.items) add(p, gap)
  for (const p of data.value?.more ?? []) add(p)
  return [...byKey.values()].sort((a, b) => Number(!!b.occasions.length) - Number(!!a.occasions.length) || b.unlocks - a.unlocks)
})
const occasionsText = (p: Piece) => t('purchases.opens', { occasions: list(p.occasions.map(o => `${t(`styles.${o.style}`)} · ${t(`seasons.${o.season}`)}`)) }, p.occasions.length)
</script>

<template>
  <section class="space-y-10">
    <header class="space-y-4">
      <h1 class="title">{{ $t('purchases.title') }}</h1>
      <p class="max-w-[60ch] text-mute">{{ $t('purchases.intro') }}</p>
    </header>

    <div v-if="status === 'pending' && !data" class="space-y-10" aria-busy="true" :aria-label="$t('purchases.loading')">
      <div v-for="n in 2" :key="n" class="grid grid-cols-3 gap-0.5 md:grid-cols-6">
        <div v-for="m in 3" :key="m" class="aspect-[3/4] animate-pulse bg-ground" />
      </div>
    </div>

    <div v-else-if="status === 'error'" class="flex flex-wrap items-center gap-x-6 gap-y-2 bg-[#fbeeed] px-4 py-3 text-alert" role="alert">
      <p>{{ $t('purchases.failed') }}</p>
      <button type="button" class="link text-alert" @click="refresh()">{{ $t('common.retry') }}</button>
    </div>

    <div v-else-if="data && !data.garments" class="flex flex-col items-center gap-5 py-24 text-center">
      <p class="label">{{ $t('common.emptyWardrobe') }}</p>
      <p class="max-w-[48ch] text-mute">{{ $t('purchases.emptyHint') }}</p>
      <NuxtLink to="/carica" class="btn btn-primary">{{ $t('common.uploadFirst') }}</NuxtLink>
    </div>

    <template v-else-if="data">
      <p v-if="!pieces.length" class="text-mute">{{ $t('purchases.nothing') }}</p>
      <ol class="divide-y divide-line border-t border-line">
        <li v-for="(p, i) in pieces" :key="`${p.typeId}-${p.family}`" class="grid gap-x-10 gap-y-3 py-6 md:grid-cols-[17rem_minmax(0,1fr)]">
          <div class="space-y-2">
            <div class="flex items-baseline justify-between gap-4 md:block md:space-y-1">
              <h2 class="label">{{ i + 1 }} · {{ what(p) }}</h2>
              <p class="label text-mute">{{ count('purchases.gains', p.unlocks) }}</p>
            </div>
            <p v-if="p.occasions.length" class="text-mute">{{ occasionsText(p) }}</p>
            <p v-if="p.with.length" class="text-mute">{{ $t('purchases.together', { items: list(p.with.map(what)) }) }}</p>
            <p v-if="p.palettes.length" class="text-mute">{{ $t('purchases.completes', { combinations: combinations(p.palettes), outfits: outfits(p.unlocks) }) }}</p>
            <a :href="`https://www.google.com/search?tbm=shop&q=${encodeURIComponent(what(p))}`" target="_blank" rel="noopener" class="link">{{ $t('purchases.search') }}<ArrowUpRight class="size-3.5" aria-hidden="true" /></a>
          </div>
          <div class="grid grid-cols-2 gap-0.5 sm:grid-cols-3 md:grid-cols-4">
            <OutfitStack :garments="p.example" :missing="{ slot: p.slot, typeId: p.typeId }" compact />
            <PurchaseSwatch :purchase="p" class="max-sm:hidden" />
          </div>
        </li>
      </ol>
    </template>
  </section>
</template>
