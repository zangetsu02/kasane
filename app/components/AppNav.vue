<script setup lang="ts">
import { Images, ScanSearch, Shirt, Upload } from '@lucide/vue'

const { counts, refresh } = useCounts()
onMounted(refresh)
const badge = computed(() => counts.value.processing + counts.value.review + counts.value.error)
const links = [
  { to: '/', label: 'Armadio', icon: Shirt },
  { to: '/carica', label: 'Carica', icon: Upload },
  { to: '/da-rivedere', label: 'Da rivedere', icon: ScanSearch, badge: true },
  { to: '/outfit', label: 'Outfit', icon: Images }
]
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-stone-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur
      md:static md:border-b md:border-t-0 dark:border-stone-800 dark:bg-stone-950/95"
    aria-label="Navigazione principale"
  >
    <ul class="mx-auto flex max-w-5xl justify-around md:justify-start md:gap-2 md:px-4">
      <li v-for="l in links" :key="l.to">
        <NuxtLink
          :to="l.to"
          class="relative flex flex-col items-center gap-0.5 px-3 py-2 text-xs text-stone-500 md:flex-row md:gap-2 md:py-3 md:text-sm"
          active-class="!text-stone-900 dark:!text-stone-100 font-medium"
          :exact-active-class="l.to === '/' ? '!text-stone-900 dark:!text-stone-100 font-medium' : undefined"
        >
          <component :is="l.icon" class="size-5" aria-hidden="true" />
          {{ l.label }}
          <span
            v-if="l.badge && badge > 0"
            class="absolute right-1 top-1 min-w-5 rounded-full bg-amber-500 px-1.5 text-center text-[11px] font-semibold leading-5 text-white md:static"
          >{{ badge }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
