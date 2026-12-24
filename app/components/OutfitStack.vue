<script setup lang="ts">
import type { GarmentDTO } from '~~/shared/types'
import type { Slot } from '~~/shared/domain'
import { placeOutfit, type FigureBox } from '~~/shared/outfit/figure'

// The outfit as if worn by an invisible body (layout in shared/outfit/figure.ts), on a cool studio grey.
// Needs cutouts trimmed to the garment (server/utils/image.ts);
// an original photo (no cutout) is multiplied onto the ground so its light background fades into the panel.
// selectable: each garment is a button (proposals); selectedId dims the others so the choice reads at a glance.
// missing: a garment the owner does not have yet (Acquisti), drawn as a dashed outline where it would be worn.
const props = defineProps<{ garments: GarmentDTO[], compact?: boolean, selectable?: boolean, selectedId?: string | null, missing?: { slot: Slot, typeId: string } }>()
const emit = defineEmits<{ select: [id: string] }>()
const { t } = useI18n()
const { typeName } = useLabels()

const MISSING = 'missing'
const placed = computed(() => placeOutfit(props.missing ? [...props.garments, { ...props.missing, id: MISSING } as unknown as GarmentDTO] : props.garments))
const shod = computed(() => props.garments.some(g => g.slot === 'feet') || props.missing?.slot === 'feet')
const extras = computed(() => props.garments.filter(g => g.slot === 'accessories'))
const dimmed = (g: GarmentDTO) => !!props.selectedId && props.selectedId !== g.id
const label = (g: GarmentDTO) => [typeName(g), g.name].filter(Boolean).join(': ') || t('common.garment')
const style = (b: FigureBox) => ({ top: `${b.top}%`, left: `${b.left}%`, width: `${b.width}%`, height: `${b.height}%`, zIndex: b.z })
</script>

<template>
  <!-- A fixed panel: every outfit is the same size. -->
  <div class="relative isolate aspect-[3/4] overflow-hidden bg-studio">
    <!-- The figure stands on the floor: a soft shadow under the shoes. -->
    <div v-if="shod" class="absolute bottom-[2%] left-1/2 h-[5%] w-[46%] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(0_0_0/0.22),transparent)]" aria-hidden="true" />
    <div class="absolute" :class="compact ? 'inset-2' : 'inset-5'">
      <template v-for="{ garment: g, box } in placed" :key="g.id">
        <div v-if="g.id === MISSING" class="absolute grid place-items-center border border-dashed border-ink/50 bg-paper/40" :style="{ ...style(box), zIndex: 50 }" aria-hidden="true">
          <span class="label text-mute">?</span>
        </div>
        <component
          :is="selectable ? 'button' : 'div'" v-else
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
      </template>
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
