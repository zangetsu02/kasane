<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'

const props = defineProps<{ garment: GarmentDTO, thumb?: boolean, showOriginal?: boolean }>()
const src = computed(() => {
  const g = props.garment
  if (props.showOriginal || g.useOriginal) return g.originalUrl
  return (props.thumb ? g.thumbUrl : g.cutoutUrl) ?? g.originalUrl
})
</script>

<template>
  <div class="checker grid place-items-center overflow-hidden rounded-xl">
    <img :src="src" :alt="garment.name ?? garment.typeLabel ?? 'Capo'" class="size-full object-contain" loading="lazy">
  </div>
</template>
