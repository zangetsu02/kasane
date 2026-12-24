<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import type { Slot } from '~~/shared/domain'

const props = defineProps<{ garments: GarmentDTO[], compact?: boolean }>()
// Top to bottom like on a body; outerwear sits above the layers it covers.
const ORDER: Slot[] = ['testa', 'capospalla', 'sopra_strato', 'sopra_base', 'sotto', 'piedi']
const body = computed(() => ORDER.flatMap(s => props.garments.filter(g => g.slot === s)))
const extras = computed(() => props.garments.filter(g => g.slot === 'accessori'))
</script>

<template>
  <div class="flex gap-2">
    <div class="flex flex-1 flex-col items-center gap-1">
      <GarmentImage v-for="g in body" :key="g.id" :garment="g" thumb :class="compact ? 'h-16 w-20' : 'h-28 w-36'" />
    </div>
    <div v-if="extras.length" class="flex w-12 flex-col gap-1">
      <GarmentImage v-for="g in extras" :key="g.id" :garment="g" thumb class="size-12" />
    </div>
  </div>
</template>
