<script setup lang="ts">
import type { OutfitDTO } from '~~/shared/types'
import { BODY_ORDER } from '~~/shared/domain'

const { t } = useI18n()
const { typeName } = useLabels()
useHead({ title: () => t('nav.outfits') })
const { data } = await useFetch<OutfitDTO[]>('/api/outfits', { default: () => [] })
// Unnamed outfits are captioned by their garments, head to feet like the stack.
const types = (o: OutfitDTO) => [...o.garments].sort((a, b) => BODY_ORDER.indexOf(a.slot!) - BODY_ORDER.indexOf(b.slot!)).map(typeName).join(' · ')
</script>

<template>
  <section>
    <header class="flex flex-wrap items-end justify-between gap-4 pb-6 md:pb-8">
      <h1 class="title">{{ $t('nav.outfits') }}</h1>
      <span class="label text-mute">{{ $t('outfits.count', { n: data.length }) }}</span>
    </header>
    <div class="grid gap-2 pb-8 sm:grid-cols-2 md:max-w-xl">
      <NuxtLink to="/outfit/occasione" class="btn btn-primary">{{ $t('outfits.whatToWear') }}</NuxtLink>
      <NuxtLink to="/outfit/nuovo" class="btn">{{ $t('outfits.compose') }}</NuxtLink>
    </div>
    <div v-if="!data.length" class="max-w-[48ch] space-y-2 border-t border-line pt-6">
      <p class="label">{{ $t('outfits.empty') }}</p>
      <p class="text-mute">{{ $t('outfits.emptyHint') }}</p>
    </div>
    <div class="grid grid-cols-2 gap-0.5 sm:grid-cols-3 md:grid-cols-5">
      <NuxtLink v-for="o in data" :key="o.id" :to="`/outfit/${o.id}`" class="group block">
        <OutfitStack :garments="o.garments" compact class="transition-opacity group-hover:opacity-85" />
        <div class="px-2 pb-3 pt-2">
          <p class="label line-clamp-2">{{ o.name || types(o) }}</p>
          <p v-if="o.style && o.season" class="label text-mute">{{ $t(`styles.${o.style}`) }} · {{ $t(`seasons.${o.season}`) }}</p>
          <p v-if="o.incomplete" class="label text-warn">{{ $t('outfits.incomplete') }}</p>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
