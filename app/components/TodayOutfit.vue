<script setup lang="ts">
import type { GenerateResult } from '~~/shared/types'
import { STYLES, seasonOfMonth, type Style } from '~~/shared/domain'

// The first proposal for today's season and the owner's usual style: the morning question, one tap from home.
const style = useStoredRef<Style>('armadio:style', 'streetwear', v => STYLES.find(s => s === currentId(v)))
const season = seasonOfMonth()
const { data } = useFetch<GenerateResult>('/api/outfits/generate', { method: 'POST', body: { style: style.value, season, pinned: [] }, server: false, lazy: true })
const today = computed(() => data.value?.proposals[0] ?? null)
const { typeName } = useLabels()
const { t, locale } = useI18n()
const names = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' })
  // Shop names run long ("SAIKURU JACKET - Giacca invernale - tnf black"): the part before the first dash is enough.
  .format(today.value?.garments.filter(g => g.slot !== 'accessories').map(g => g.name?.split(' - ')[0] || typeName(g) || t('common.garment')) ?? []))
</script>

<template>
  <NuxtLink v-if="today" to="/outfit/occasione" class="group grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 md:max-w-md">
    <OutfitStack :garments="today.garments" compact class="transition-opacity group-hover:opacity-85" />
    <div class="min-w-0">
      <p class="label text-mute">{{ $t('wardrobe.today', { style: $t(`styles.${style}`), season: $t(`seasons.${season}`) }) }}</p>
      <p class="label line-clamp-2 pt-1">{{ names }}</p>
      <span class="link group-hover:underline">{{ $t('wardrobe.seeProposals') }}</span>
    </div>
  </NuxtLink>
</template>
