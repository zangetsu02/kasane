<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'

defineProps<{ garment: GarmentDTO }>()
</script>

<template>
  <NuxtLink :to="`/capi/${garment.id}`" class="group block">
    <GarmentImage :garment="garment" thumb class="aspect-square transition group-hover:opacity-90" />
    <div class="mt-1.5 flex items-center gap-1.5">
      <span v-for="c in garment.colors" :key="c.hex" class="size-3 rounded-full ring-1 ring-black/10" :style="{ background: c.hex }" />
      <span class="truncate text-sm">{{ garment.name || garment.typeLabel }}</span>
    </div>
  </NuxtLink>
</template>
