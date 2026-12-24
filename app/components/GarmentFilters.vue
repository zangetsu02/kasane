<script setup lang="ts">
import { COLOR_FAMILIES, type ColorFamily } from '~~/shared/color'
import { STYLES, SECTIONS, SEASONS, type Style, type Season } from '~~/shared/domain'

export type Filters = { typeId?: string, family?: ColorFamily, style?: Style, season?: Season }
const model = defineModel<Filters>({ required: true })
const set = (k: keyof Filters, v: string) => (model.value = { ...model.value, [k]: v || undefined })
const active = computed(() => Object.values(model.value).some(Boolean))
const { bySection } = useGarmentTypes()
const { shows } = useSettings()
const { t } = useI18n()
const { category } = useLabels()
// Categories of the other gender are hidden, except the one currently filtered on.
const categoryGroups = computed(() => SECTIONS.map(s => ({ label: t(`sections.${s}`), options: bySection.value[s].filter(x => shows(x.gender) || x.id === model.value.typeId) })))
const filters = computed(() => [
  { key: 'family', label: t('filters.colour'), options: COLOR_FAMILIES.map(v => [v, t(`families.${v}`)]) },
  { key: 'style', label: t('common.style'), options: STYLES.map(v => [v, t(`styles.${v}`)]) },
  { key: 'season', label: t('common.season'), options: SEASONS.map(v => [v, t(`seasons.${v}`)]) }
] as const)
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-6 gap-y-1 md:gap-x-10">
    <PickMenu
      :model-value="model.typeId" :label="$t('filters.category')" :all-label="$t('filters.allCategories')"
      :groups="categoryGroups.map(g => ({ label: g.label, options: g.options.map(x => ({ value: x.id, label: category(x.id, x.label)! })) }))"
      @update:model-value="v => set('typeId', v ?? '')"
    />
    <PickMenu
      v-for="f in filters" :key="f.key" :model-value="model[f.key]" :label="f.label" :all-label="$t('filters.all', { label: f.label })"
      :groups="[{ options: f.options.map(o => ({ value: o[0]!, label: o[1]! })) }]"
      @update:model-value="v => set(f.key, v ?? '')"
    />
    <button v-if="active" type="button" class="link ml-auto shrink-0 text-mute" @click="model = {}">{{ $t('filters.reset') }}</button>
  </div>
</template>
