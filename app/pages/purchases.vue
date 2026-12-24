<script setup lang="ts">
import type { PurchaseDTO, PurchasesResult } from '~~/shared/types'

// Italian URL, like the other pages.
definePageMeta({ path: '/acquisti' })
const { t, locale } = useI18n()
const { category, palette } = useLabels()
useHead({ title: () => t('purchases.title') })

// Lazy: the page draws at once and shows its shape while the server tries the purchases.
const { data, status, refresh } = useFetch<PurchasesResult>('/api/purchases', { lazy: true })
const outfits = (n: number) => t('purchases.outfits', n)
// "your 'camo, black and pink'" for the owner's own, the book number for Wada's; two named, the rest counted.
const combinations = (names: string[]) => {
  const [a, b] = names.slice(0, 2).map(n => n.startsWith('Wada') ? n : t('purchases.yours', { name: palette(n) }))
  const rest = names.length - 2
  if (!b) return a
  return rest > 0 ? t('purchases.pairAndMore', { a, b, n: rest }, rest) : t('purchases.pair', { a, b })
}
const what = (p: PurchaseDTO) => t('purchases.what', { type: category(p.typeId, p.typeLabel), colour: t(`families.${p.family}`).toLocaleLowerCase(locale.value) })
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
      <section class="space-y-6" aria-labelledby="gaps">
        <h2 id="gaps" class="label border-t border-line pt-6">{{ $t('purchases.gaps') }}</h2>
        <p v-if="!data.gaps.length" class="text-mute">{{ $t('purchases.noGaps') }}</p>
        <article v-for="gap in data.gaps" :key="`${gap.style}-${gap.season}`" class="space-y-3">
          <div class="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 class="text-base">{{ $t('common.occasionFor', { style: $t(`styles.${gap.style}`), season: $t(`seasons.${gap.season}`) }) }}</h3>
            <p class="label text-mute">{{ $t('purchases.items', gap.items.length) }} · {{ outfits(gap.unlocks) }}</p>
          </div>
          <ul class="grid grid-cols-3 gap-0.5 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
            <li v-for="p in gap.items" :key="p.typeId">
              <PurchaseSwatch :purchase="p" />
            </li>
          </ul>
        </article>
      </section>

      <section class="space-y-6" aria-labelledby="more">
        <h2 id="more" class="label border-t border-line pt-6">{{ $t('purchases.more') }}</h2>
        <p v-if="!data.more.length" class="text-mute">{{ $t('purchases.noMore') }}</p>
        <ol class="divide-y divide-line border-y border-line">
          <li v-for="p in data.more" :key="p.typeId" class="grid grid-cols-[5.5rem_1fr] items-center gap-4 py-3 md:grid-cols-[7rem_1fr_auto] md:gap-8">
            <PurchaseSwatch :purchase="p" bare />
            <div class="min-w-0 space-y-1">
              <p class="label">{{ what(p) }}</p>
              <p v-if="p.palettes.length" class="text-mute">{{ $t('purchases.completes', { combinations: combinations(p.palettes), outfits: outfits(p.unlocks) }) }}</p>
              <p v-else class="text-mute">{{ $t('purchases.basic', p.unlocks) }}</p>
              <div v-if="p.example.length" class="flex items-center gap-0.5 pt-1 md:hidden">
                <GarmentImage v-for="g in p.example" :key="g.id" :garment="g" thumb class="h-10 w-8" />
              </div>
            </div>
            <div v-if="p.example.length" class="hidden items-center gap-2 md:flex">
              <span class="label text-mute">{{ $t('purchases.goesWith') }}</span>
              <GarmentImage v-for="g in p.example" :key="g.id" :garment="g" thumb class="h-14 w-11" />
            </div>
          </li>
        </ol>
      </section>
    </template>
  </section>
</template>
