<script setup lang="ts">
import type { GarmentDTO } from '~~/shared/types'

defineProps<{ garment: GarmentDTO, captionClass?: unknown }>()
const { typeName } = useLabels()
</script>

<template>
  <NuxtLink :to="`/capi/${garment.id}`" class="group block" :aria-label="garment.name || typeName(garment) || $t('common.garment')">
    <GarmentImage :garment="garment" thumb class="aspect-[3/4] transition-opacity group-hover:opacity-85" />
    <div :class="captionClass" class="flex items-center justify-between gap-2 px-2 pb-3 pt-2">
      <span class="label truncate">{{ garment.name || typeName(garment) }}</span>
      <span class="flex shrink-0 gap-[3px]">
        <span v-for="c in garment.colors" :key="c.hex" class="size-2.5 border border-black/15" :style="{ background: c.hex }" />
      </span>
    </div>
  </NuxtLink>
</template>
