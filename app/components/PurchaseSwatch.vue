<script setup lang="ts">
import type { PurchaseDTO } from '~~/shared/types'

// A garment not bought yet: a fabric sample of its colour on the garment ground, named underneath (unless bare).
defineProps<{ purchase: PurchaseDTO, bare?: boolean }>()
const { category } = useLabels()
</script>

<template>
  <figure>
    <div class="grid aspect-[3/4] place-items-center bg-ground">
      <span class="block aspect-square w-1/2 border border-black/10" :style="{ background: purchase.hex }" />
    </div>
    <figcaption v-if="!bare" class="space-y-0.5 px-2 pb-3 pt-2">
      <span class="label block truncate">{{ category(purchase.typeId, purchase.typeLabel) }}</span>
      <span class="label block text-mute">{{ $t(`families.${purchase.family}`) }}</span>
    </figcaption>
    <figcaption v-else class="sr-only">{{ category(purchase.typeId, purchase.typeLabel) }} {{ $t(`families.${purchase.family}`) }}</figcaption>
  </figure>
</template>
