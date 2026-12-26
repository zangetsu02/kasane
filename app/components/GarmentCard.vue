<script setup lang="ts">
import type { GarmentDTO } from '~~/shared/types'

import { colorFamily } from '~~/shared/color'

const props = defineProps<{ garment: GarmentDTO, captionClass?: unknown }>()
// The garment last opened carries the shared name, so it grows into its page and back into the grid.
const opened = useState<string | null>('opened-garment', () => null)
const { typeName } = useLabels()
const { t } = useI18n()
// The category is already named over the grid: an unnamed garment is told apart by its main colour.
const colourName = computed(() => props.garment.colors[0] ? t(`families.${colorFamily(props.garment.colors[0].hex)}`) : null)
</script>

<template>
  <NuxtLink :to="`/capi/${garment.id}`" class="group block" :aria-label="garment.name || typeName(garment) || $t('common.garment')" @click="opened = garment.id">
    <GarmentImage :garment="garment" thumb class="aspect-[3/4] transition-opacity group-hover:opacity-85" :style="opened === garment.id && { viewTransitionName: 'garment' }" />
    <div :class="captionClass" class="flex items-center justify-between gap-2 px-2 pb-3 pt-2">
      <span v-if="garment.name" class="label truncate">{{ garment.name }}</span>
      <span v-else class="label truncate text-mute">{{ colourName ?? typeName(garment) }}</span>
      <span class="flex shrink-0 gap-[3px]">
        <span v-for="c in garment.colors" :key="c.hex" class="size-2.5 border border-black/15" :style="{ background: c.hex }" />
      </span>
    </div>
  </NuxtLink>
</template>
