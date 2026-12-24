<script setup lang="ts">
const { counts, refresh } = useCounts()
onMounted(refresh)
const badge = computed(() => counts.value.processing + counts.value.review + counts.value.error)
const links = [
  { to: '/', label: 'Armadio' },
  { to: '/carica', label: 'Carica' },
  { to: '/da-rivedere', label: 'Da rivedere', badge: true },
  { to: '/outfit', label: 'Outfit' },
  { to: '/acquisti', label: 'Acquisti' }
]
const on = 'underline'
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]
      md:static md:border-0 md:pb-0"
    aria-label="Navigazione principale"
  >
    <div class="mx-auto flex max-w-[90rem] items-center md:px-10 md:pt-8">
      <ul class="flex flex-1 justify-around md:justify-end md:gap-8">
        <li v-for="l in links" :key="l.to">
          <NuxtLink
            :to="l.to"
            class="label flex h-14 items-center gap-1 px-1.5 underline-offset-[6px] hover:underline md:h-auto md:px-0"
            :active-class="l.to === '/' ? undefined : on"
            :exact-active-class="l.to === '/' ? on : undefined"
          >
            {{ l.label }}
            <sup v-if="l.badge && badge > 0" class="text-[11px] tracking-normal" :aria-label="`${badge} da rivedere`">{{ badge }}</sup>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
</template>
