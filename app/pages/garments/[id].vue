<script setup lang="ts">
import { ArrowLeft, ArrowUpRight } from '@lucide/vue'
import { colorFamily } from '~~/shared/color'
import type { GarmentDTO, OutfitDTO } from '~~/shared/types'
import type { GarmentPatch } from '~~/shared/schemas'

// Italian URL kept for the owner's links and bookmarks.
definePageMeta({ path: '/capi/:id' })

const route = useRoute()
useState<string | null>('opened-garment').value = route.params.id as string // a deep link still lands back on its tile
const id = route.params.id as string
const { data: garment, error, refresh } = await useFetch<GarmentDTO>(`/api/garments/${id}`)
const { t } = useI18n()
const { typeName } = useLabels()
useHead({ title: () => (garment.value && (garment.value.name || typeName(garment.value))) || t('common.garment') })

const { data: outfits } = useFetch<OutfitDTO[]>('/api/outfits', { query: { garment: id }, default: () => [], server: false })

// Opened to look at it: the garment reads as text first, and the form only opens on "Modifica".
const editing = ref(false)
const { busy, fields: errors, saved, run } = useSaveAction()
const save = (patch: GarmentPatch) => run(async () => {
  await $fetch(garmentUrl(id), { method: 'PATCH', body: patch })
  await refresh()
  editing.value = false
})
// Saving the AI's picks as they are is how the owner says they are right.
const acceptSuggestions = () => garment.value && save(Object.fromEntries(garment.value.suggested.map(k => [k, garment.value![k]])) as GarmentPatch)

const facts = computed(() => {
  const g = garment.value
  if (!g) return []
  const words = (keys: string[], group: string) => keys.map(k => t(`${group}.${k}`)).join(', ')
  return [
    { key: 'typeId', label: t('form.category'), value: typeName(g) ?? t('common.uncategorised') },
    { key: 'colors', label: t('garment.colours'), value: '', colours: g.colors.map(c => ({ hex: c.hex, name: t(`families.${colorFamily(c.hex)}`) })) },
    { key: 'styles', label: t('common.style'), value: words(g.styles, 'styles') },
    { key: 'seasons', label: t('common.season'), value: words(g.seasons, 'seasons') },
    { key: 'pattern', label: t('form.pattern'), value: g.pattern ? t(`patterns.${g.pattern}`) : '' },
    ...(g.slot === 'bottom' ? [{ key: 'fit', label: t('form.fit'), value: g.fit ? t(`fits.${g.fit}`) : '' }] : []),
    ...(g.notes ? [{ key: 'notes', label: t('form.notes'), value: g.notes }] : [])
  ]
})

async function remove() {
  if (!window.confirm(t('garment.confirmDelete'))) return
  await $fetch(garmentUrl(id), { method: 'DELETE' })
  await navigateTo('/')
}
</script>

<template>
  <section v-if="garment" class="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16">
    <div>
      <NuxtLink to="/" class="link -mt-3 md:hidden"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.wardrobe') }}</NuxtLink>
      <GarmentImage :garment="garment" class="aspect-[4/5] md:sticky md:top-6" style="view-transition-name: garment" />
    </div>
    <div class="space-y-8">
      <NuxtLink to="/" class="link hidden md:inline-flex"><ArrowLeft class="size-3.5" aria-hidden="true" />{{ $t('nav.wardrobe') }}</NuxtLink>
      <header class="flex items-start justify-between gap-4">
        <div class="min-w-0 space-y-1.5">
        <h1 class="text-base font-normal uppercase tracking-[.12em]">{{ garment.name || typeName(garment) }}</h1>
        <!-- Unnamed garments are titled by their category: don't say it twice. -->
        <p v-if="garment.name || garment.brand" class="label text-mute">{{ [garment.brand, typeName(garment) ?? $t('common.uncategorised')].filter(Boolean).join(' · ') }}</p>
        <a v-if="garment.sourceUrl" :href="garment.sourceUrl" target="_blank" rel="noopener" class="link">{{ $t('garment.seeInShop') }}<ArrowUpRight class="size-3.5" aria-hidden="true" /></a>
        </div>
        <button v-if="!editing" type="button" class="link shrink-0" @click="editing = true">{{ $t('garment.edit') }}</button>
      </header>
      <template v-if="!editing">
        <dl class="grid grid-cols-[7rem_minmax(0,1fr)] md:grid-cols-[9rem_minmax(0,1fr)]">
          <template v-for="f in facts" :key="f.key">
            <dt class="label border-b border-line py-3.5 text-mute">{{ f.label }}</dt>
            <dd class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3">
              <span v-for="c in f.colours" :key="c.hex" class="flex items-center gap-2"><span class="size-2.5 border border-black/15" :style="{ background: c.hex }" />{{ c.name }}</span>
              <span v-if="f.value">{{ f.value }}</span>
              <span v-else-if="!f.colours" class="text-mute">{{ $t('garment.notSet') }}</span>
              <AiTag v-if="garment.suggested.includes(f.key as never)" class="!ml-0" />
            </dd>
          </template>
        </dl>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p v-if="garment.suggested.length" class="label text-mute">{{ $t('garment.aiPicked', garment.suggested.length) }}</p>
          <button v-if="garment.suggested.length" type="button" class="link" :disabled="busy" @click="acceptSuggestions">{{ $t('garment.aiOk') }}</button>
          <p v-if="saved" class="label" role="status">{{ $t('common.saved') }}</p>
        </div>
        <NuxtLink :to="{ path: '/outfit/nuovo', query: { items: garment.id } }" class="btn btn-primary w-full">{{ $t('garment.makeOutfit') }}</NuxtLink>
        <Transition name="fade">
        <div v-if="outfits.length" class="space-y-2">
          <h2 class="label">{{ $t('garment.inOutfits', outfits.length) }}</h2>
          <div class="grid grid-cols-3 gap-0.5">
            <NuxtLink v-for="o in outfits.slice(0, 6)" :key="o.id" :to="`/outfit/${o.id}`" class="transition-opacity hover:opacity-85" :aria-label="o.name || $t('garment.outfitOf', { n: o.garments.length })">
              <OutfitStack :garments="o.garments" compact />
            </NuxtLink>
          </div>
        </div>
        </Transition>
      </template>
      <template v-else>
        <GarmentForm :key="garment.cutoutPath ?? ''" :garment="garment" :submit-label="$t('garment.saveChanges')" :busy="busy" :errors="errors" @save="save">
          <template #actions>
            <button type="button" class="link" @click="editing = false">{{ $t('common.cancel') }}</button>
          </template>
        </GarmentForm>
        <!-- Destroying sits apart from saving, so a hurried tap on "Salva" can never land on it. -->
        <div class="border-t border-line pt-6">
          <button type="button" class="link text-alert" @click="remove">{{ $t('garment.delete') }}</button>
        </div>
      </template>
    </div>
  </section>
  <div v-else-if="error" class="flex flex-col items-center gap-5 py-24">
    <p class="label">{{ $t('garment.notFound') }}</p>
    <NuxtLink to="/" class="btn">{{ $t('garment.back') }}</NuxtLink>
  </div>
</template>
