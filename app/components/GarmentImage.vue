<script setup lang="ts">
import type { GarmentDTO } from '~~/shared/types'

// bare: no ground of its own, for garments drawn together on one panel (an outfit).
const props = defineProps<{ garment: GarmentDTO, thumb?: boolean, showOriginal?: boolean, bare?: boolean }>()
const { typeName } = useLabels()
const src = computed(() => {
  const g = props.garment
  if (props.showOriginal || g.useOriginal) return g.originalUrl
  return (props.thumb ? g.thumbUrl : g.cutoutUrl) ?? g.originalUrl
})
</script>

<template>
  <div class="flex items-center justify-center overflow-hidden" :class="!bare && 'bg-ground'">
    <img :src="src" :alt="garment.name ?? typeName(garment) ?? $t('common.garment')" class="size-full object-contain" :class="!bare && 'p-[11%]'" loading="lazy">
  </div>
</template>
