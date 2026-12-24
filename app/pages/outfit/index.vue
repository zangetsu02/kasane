<script setup lang="ts">
import { Plus } from '@lucide/vue'
import type { OutfitDTO } from '~~/shared/types'
import { BODY_ORDER, SEASONS, type Season } from '~~/shared/domain'

const { t } = useI18n()
const { typeName } = useLabels()
useHead({ title: () => t('nav.outfits') })
const { data } = await useFetch<OutfitDTO[]>('/api/outfits', { default: () => [] })
// Unnamed outfits are captioned by their garments, head to feet like the stack.
// Filtered by season, each with its count; seasons with no outfit are left out.
const season = ref<Season | null>(null)
const seasons = computed(() => SEASONS.map(s => ({ s, n: data.value.filter(o => o.season === s).length })).filter(x => x.n))
const shown = computed(() => season.value ? data.value.filter(o => o.season === season.value) : data.value)
const types = (o: OutfitDTO) => [...o.garments].sort((a, b) => BODY_ORDER.indexOf(a.slot!) - BODY_ORDER.indexOf(b.slot!)).map(typeName).join(' · ')
</script>

<template>
  <section>
    <header class="flex flex-wrap items-end justify-between gap-4 pb-4 md:pb-6">
      <h1 class="title">{{ $t('nav.outfits') }}</h1>
      <NuxtLink to="/outfit/nuovo" class="link"><Plus class="size-3.5" aria-hidden="true" />{{ $t('outfits.compose') }}</NuxtLink>
    </header>
    <div v-if="seasons.length > 1" class="flex flex-wrap gap-x-6 pb-2 md:gap-x-8" role="group" :aria-label="$t('common.season')">
      <button type="button" class="label min-h-11 underline-offset-[6px]" :class="season ? 'text-mute hover:text-ink' : 'underline'" :aria-pressed="!season" @click="season = null">{{ $t('outfits.all', { n: data.length }) }}</button>
      <button v-for="x in seasons" :key="x.s" type="button" class="label min-h-11 underline-offset-[6px]" :class="season === x.s ? 'underline' : 'text-mute hover:text-ink'" :aria-pressed="season === x.s" @click="season = x.s">{{ $t(`seasons.${x.s}`) }} {{ x.n }}</button>
    </div>
    <div v-if="!data.length" class="max-w-[48ch] space-y-4 border-t border-line pt-6">
      <p class="label">{{ $t('outfits.empty') }}</p>
      <p class="text-mute">{{ $t('outfits.emptyHint') }}</p>
      <NuxtLink to="/outfit/occasione" class="btn btn-primary">{{ $t('outfits.whatToWear') }}</NuxtLink>
    </div>
    <div class="grid grid-cols-2 gap-0.5 sm:grid-cols-3 md:grid-cols-5">
      <NuxtLink v-for="o in shown" :key="o.id" :to="`/outfit/${o.id}`" class="group block">
        <OutfitStack :garments="o.garments" compact class="transition-opacity group-hover:opacity-85" />
        <div class="px-2 pb-3 pt-2">
          <p v-if="o.incomplete" class="label text-warn">{{ $t('outfits.incomplete') }}</p>
          <p class="label line-clamp-2" :class="!o.name && 'text-mute'">{{ o.name || types(o) }}</p>
          <p v-if="o.style && o.season" class="label text-mute">{{ $t(`styles.${o.style}`) }} · {{ $t(`seasons.${o.season}`) }}</p>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
