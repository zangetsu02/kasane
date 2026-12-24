<script setup lang="ts">
import type { OutfitDTO } from '~~/server/utils/outfits'
import { FORMALITY_LABELS, SEASON_LABELS, type Slot } from '~~/shared/domain'

useHead({ title: 'Outfit · Armadio' })
const { data } = await useFetch<OutfitDTO[]>('/api/outfits', { default: () => [] })
// Unnamed outfits are captioned by their garments, head to feet like the stack.
const ORDER: Slot[] = ['testa', 'capospalla', 'sopra_strato', 'sopra_base', 'sotto', 'piedi', 'accessori']
const types = (o: OutfitDTO) => [...o.garments].sort((a, b) => ORDER.indexOf(a.slot!) - ORDER.indexOf(b.slot!)).map(g => g.typeLabel).join(' · ')
</script>

<template>
  <section>
    <header class="flex flex-wrap items-end justify-between gap-4 pb-6 md:pb-8">
      <h1 class="title">Outfit</h1>
      <span class="label text-mute">{{ data.length }} salvati</span>
    </header>
    <div class="grid gap-2 pb-8 sm:grid-cols-2 md:max-w-xl">
      <NuxtLink to="/outfit/occasione" class="btn btn-primary">Cosa mi metto?</NuxtLink>
      <NuxtLink to="/outfit/nuovo" class="btn">Componi a mano</NuxtLink>
    </div>
    <div v-if="!data.length" class="py-16 text-center"><p class="label text-mute">Nessun outfit salvato</p></div>
    <div class="grid grid-cols-2 gap-0.5 sm:grid-cols-3 md:grid-cols-5">
      <NuxtLink v-for="o in data" :key="o.id" :to="`/outfit/${o.id}`" class="group block">
        <OutfitStack :garments="o.garments" compact class="transition-opacity group-hover:opacity-85" />
        <div class="px-2 pb-3 pt-2">
          <p class="label line-clamp-2">{{ o.name || types(o) }}</p>
          <p v-if="o.formality && o.season" class="label text-mute">{{ FORMALITY_LABELS[o.formality] }} · {{ SEASON_LABELS[o.season] }}</p>
          <p v-if="o.incomplete" class="label text-warn">Incompleto</p>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
