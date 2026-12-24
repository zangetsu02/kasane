<script setup lang="ts">
import { Sparkles, Plus } from '@lucide/vue'
import type { OutfitDTO } from '~~/server/utils/outfits'
import { FORMALITY_LABELS, SEASON_LABELS } from '~~/shared/domain'

useHead({ title: 'Outfit · Armadio' })
const { data } = await useFetch<OutfitDTO[]>('/api/outfits', { default: () => [] })
</script>

<template>
  <section class="space-y-4">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Outfit</h1>
      <div class="flex gap-2">
        <NuxtLink to="/outfit/occasione" class="btn btn-primary"><Sparkles class="size-4" aria-hidden="true" />Per un’occasione</NuxtLink>
        <NuxtLink to="/outfit/nuovo" class="btn"><Plus class="size-4" aria-hidden="true" />Componi</NuxtLink>
      </div>
    </header>
    <p v-if="!data.length" class="py-16 text-center text-stone-500">Nessun outfit salvato.</p>
    <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      <NuxtLink v-for="o in data" :key="o.id" :to="`/outfit/${o.id}`" class="rounded-2xl border border-stone-200 p-3 hover:border-stone-400 dark:border-stone-800">
        <OutfitStack :garments="o.garments" compact />
        <div class="mt-2 flex items-center justify-between gap-2 text-sm">
          <span class="truncate">{{ o.name || (o.formality && o.season ? `${FORMALITY_LABELS[o.formality]} · ${SEASON_LABELS[o.season]}` : 'Outfit') }}</span>
          <span v-if="o.incomplete" class="shrink-0 rounded-full bg-amber-100 px-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">incompleto</span>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
