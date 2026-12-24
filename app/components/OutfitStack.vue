<script setup lang="ts">
import type { GarmentDTO } from '~~/shared/types'
import type { Slot } from '~~/shared/domain'

// The outfit as if worn by an invisible body: every garment in its place and at body scale, the top over
// the waistband, the shoes over the hem. Needs cutouts trimmed to the garment (server/utils/image.ts);
// an original photo (no cutout) is multiplied onto the ground so its light background fades into the panel.
// selectable: each garment is a button (proposals); selectedId dims the others so the choice reads at a glance.
const props = defineProps<{ garments: GarmentDTO[], compact?: boolean, selectable?: boolean, selectedId?: string | null }>()
const emit = defineEmits<{ select: [id: string] }>()

type Box = { top: number, left: number, width: number, height: number, z: number, anchor: 'top' | 'bottom' }
// Percent of the panel (3:4). The top's hem sits on 49%, the trousers start at 45%: 4% of overlap at the waist.
const PLACES: Partial<Record<Slot, Box>> = {
  head: { top: 0, left: 37, width: 26, height: 9, z: 50, anchor: 'bottom' },
  top: { top: 7, left: 18, width: 64, height: 42, z: 30, anchor: 'bottom' },
  dress: { top: 8, left: 22, width: 56, height: 76, z: 30, anchor: 'top' },
  bottom: { top: 45, left: 30, width: 40, height: 44, z: 10, anchor: 'top' },
  feet: { top: 85, left: 30, width: 40, height: 14, z: 40, anchor: 'bottom' }
}
// Layers on the body, outermost first: the coat in front on the left, the inner ones peeking out on the right
// as on a body, so every garment shows (and stays tappable) like a styled flat lay.
const TORSO: Slot[] = ['outerwear', 'layer', 'top']
const STEP = 16 // percent of the panel between two layers: enough for each to show its own shape

const placed = computed(() => {
  const torso = TORSO.flatMap(s => props.garments.filter(g => g.slot === s))
  const hasDress = props.garments.some(g => g.slot === 'dress')
  const out: { g: GarmentDTO, box: Box }[] = []
  torso.forEach((g, i) => {
    const base = hasDress && g.slot === 'outerwear' ? { ...PLACES.top!, z: 35 } : PLACES.top!
    const shift = (i - (torso.length - 1) / 2) * STEP
    const narrower = (torso.length - 1) * 10
    out.push({ g, box: { ...base, left: base.left + narrower / 2 + shift, width: base.width - narrower, top: base.top + i * 2, z: base.z + torso.length - i } })
  })
  for (const g of props.garments) {
    const box = g.slot && !TORSO.includes(g.slot) ? PLACES[g.slot] : undefined
    if (box) out.push({ g, box })
  }
  return out
})
const extras = computed(() => props.garments.filter(g => g.slot === 'accessories'))
const dimmed = (g: GarmentDTO) => !!props.selectedId && props.selectedId !== g.id
const label = (g: GarmentDTO) => [g.typeLabel, g.name].filter(Boolean).join(': ') || 'Capo'
const style = (b: Box) => ({ top: `${b.top}%`, left: `${b.left}%`, width: `${b.width}%`, height: `${b.height}%`, zIndex: b.z })
</script>

<template>
  <!-- A fixed panel: every outfit is the same size. -->
  <div class="relative aspect-[3/4] overflow-hidden bg-ground">
    <div class="absolute" :class="compact ? 'inset-2' : 'inset-5'">
      <component
        :is="selectable ? 'button' : 'div'" v-for="{ g, box } in placed" :key="g.id"
        :type="selectable ? 'button' : undefined" :aria-pressed="selectable ? selectedId === g.id : undefined" :aria-label="selectable ? label(g) : undefined"
        class="absolute flex justify-center transition-opacity duration-200" :class="[box.anchor === 'top' ? 'items-start' : 'items-end', dimmed(g) && 'opacity-30', selectable && 'cursor-pointer', g.useOriginal && 'mix-blend-multiply']"
        :style="style(box)"
        @click="selectable && emit('select', g.id)"
      >
        <img
          :src="g.useOriginal ? g.originalUrl : (compact ? g.thumbUrl : g.cutoutUrl) ?? g.originalUrl" :alt="selectable ? '' : label(g)" loading="lazy"
          class="max-h-full max-w-full object-contain"
          :class="g.useOriginal ? 'brightness-[1.06]' : 'drop-shadow-[0_8px_10px_rgb(0_0_0/0.14)]'"
        >
      </component>
    </div>
    <div v-if="extras.length" class="absolute left-2 top-2 z-[60] flex flex-col gap-1" :class="compact ? 'w-8' : 'w-12'">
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
