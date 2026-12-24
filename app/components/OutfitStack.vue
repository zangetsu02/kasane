<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import { BODY_ORDER } from '~~/shared/domain'

// selectable: each garment is a button (proposals); selectedId dims the others so the choice reads at a glance.
const props = defineProps<{ garments: GarmentDTO[], compact?: boolean, selectable?: boolean, selectedId?: string | null }>()
const emit = defineEmits<{ select: [id: string] }>()
// Top to bottom like on a body; outerwear sits above the layers it covers.
const ORDER = BODY_ORDER.filter(s => s !== 'accessori')
const body = computed(() => ORDER.flatMap(s => props.garments.filter(g => g.slot === s)))
const extras = computed(() => props.garments.filter(g => g.slot === 'accessori'))
const dimmed = (g: GarmentDTO) => !!props.selectedId && props.selectedId !== g.id
const label = (g: GarmentDTO) => [g.typeLabel, g.name].filter(Boolean).join(': ') || 'Capo'
</script>

<template>
  <!-- A fixed panel: every outfit is the same size, the garments share its height. -->
  <div class="flex aspect-[3/4] gap-2 bg-ground" :class="compact ? 'p-3' : 'p-5'">
    <div class="flex min-h-0 flex-1 flex-col items-stretch gap-1">
      <component
        :is="selectable ? 'button' : 'div'" v-for="g in body" :key="g.id"
        :type="selectable ? 'button' : undefined" :aria-pressed="selectable ? selectedId === g.id : undefined" :aria-label="selectable ? label(g) : undefined"
        class="min-h-0 flex-1 transition-opacity duration-200" :class="[dimmed(g) && 'opacity-30', selectable && 'cursor-pointer']"
        @click="selectable && emit('select', g.id)"
      >
        <GarmentImage :garment="g" thumb bare class="size-full" />
      </component>
    </div>
    <div v-if="extras.length" class="flex flex-col gap-2" :class="compact ? 'w-10' : 'w-14'">
      <component
        :is="selectable ? 'button' : 'div'" v-for="g in extras" :key="g.id"
        :type="selectable ? 'button' : undefined" :aria-pressed="selectable ? selectedId === g.id : undefined" :aria-label="selectable ? label(g) : undefined"
        class="aspect-square w-full transition-opacity duration-200" :class="dimmed(g) && 'opacity-30'"
        @click="selectable && emit('select', g.id)"
      >
        <GarmentImage :garment="g" thumb bare class="size-full" />
      </component>
    </div>
  </div>
</template>
