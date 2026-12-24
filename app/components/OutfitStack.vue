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
  <div class="flex gap-2 bg-ground" :class="compact ? 'p-3' : 'p-6'">
    <div class="flex flex-1 flex-col items-center">
      <GarmentImage v-for="g in body" :key="g.id" :garment="g" thumb bare :class="compact ? 'h-[4.5rem] w-full' : 'h-36 w-full'" />
    </div>
    <div v-if="extras.length" class="flex flex-col gap-2" :class="compact ? 'w-10' : 'w-16'">
      <GarmentImage v-for="g in extras" :key="g.id" :garment="g" thumb bare class="aspect-square w-full" />
    </div>
  </div>
</template>
