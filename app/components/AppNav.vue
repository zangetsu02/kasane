<script setup lang="ts">
const { counts, refresh } = useCounts()
onMounted(refresh)
const badge = computed(() => counts.value.processing + counts.value.review + counts.value.error)
// The daily question first, loading last: "Da rivedere" lives under Carica, with its count.
const links = [
  { to: '/', label: 'nav.wardrobe', match: (p: string) => p === '/' || p.startsWith('/capi') },
  { to: '/outfit/occasione', label: 'nav.occasion', match: (p: string) => p.startsWith('/outfit/occasione') },
  { to: '/outfit', label: 'nav.outfits', match: (p: string) => p.startsWith('/outfit') && !p.startsWith('/outfit/occasione') },
  { to: '/acquisti', label: 'nav.purchases', match: (p: string) => p.startsWith('/acquisti') },
  { to: '/carica', label: 'nav.upload', badge: true, match: (p: string) => p.startsWith('/carica') || p.startsWith('/da-rivedere') }
]
const route = useRoute()
</script>

<template>
  <!-- Its own transition layer: the menu stays still while the page under it changes. -->
  <nav
    style="view-transition-name: nav"
    class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]
      md:static md:border-0 md:pb-0"
    :aria-label="$t('nav.label')"
  >
    <div class="mx-auto flex max-w-[90rem] items-center md:px-10 md:pt-8">
      <!-- On the PC the name heads every page, on the same line as the menu. -->
      <NuxtLink to="/" class="title hidden md:block" :aria-label="$t('nav.wardrobe')">Kasane</NuxtLink>
      <ul class="flex flex-1 justify-around md:justify-end md:gap-8">
        <li v-for="l in links" :key="l.to">
          <NuxtLink
            :to="l.to"
            class="label flex h-14 items-center gap-1 px-1.5 underline-offset-[6px] hover:underline md:h-11 md:px-0"
            :class="l.match(route.path) && 'underline'" :aria-current="l.match(route.path) ? 'page' : undefined"
            active-class="" exact-active-class=""
          >
            {{ $t(l.label) }}
            <sup v-if="l.badge && badge > 0" class="text-[11px] tracking-normal" :aria-label="$t('nav.toReview', { n: badge })">{{ badge }}</sup>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
</template>
