<script setup lang="ts">
import { Settings } from '@lucide/vue'

defineProps<{ count: number }>()
</script>

<template>
  <span class="label text-mute">{{ $t('wardrobe.count', count) }}</span>
  <NuxtLink to="/impostazioni" class="flex size-11 items-center justify-end" :aria-label="$t('wardrobe.settings')"><Settings class="size-4" aria-hidden="true" /></NuxtLink>
</template>
