<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { COLOR_FAMILIES, type ColorFamily } from '~~/shared/color'
import { STYLES, SECTIONS, SEASONS, type Style, type Season } from '~~/shared/domain'

export type Filters = { typeId?: string, family?: ColorFamily, style?: Style, season?: Season }
const model = defineModel<Filters>({ required: true })
const set = (k: keyof Filters, v: string) => (model.value = { ...model.value, [k]: v || undefined })
const active = computed(() => Object.values(model.value).some(Boolean))
const { types, bySection } = useGarmentTypes()
const { shows } = useSettings()
const { t } = useI18n()
const { category } = useLabels()
// Categories of the other gender are hidden, except the one currently filtered on.
const categoryGroups = computed(() => SECTIONS.map(s => ({ label: t(`sections.${s}`), options: bySection.value[s].filter(x => shows(x.gender) || x.id === model.value.typeId) })))
const categoryLabel = computed(() => { const x = types.value.find(x => x.id === model.value.typeId); return x && category(x.id, x.label) })
const filters = computed(() => [
  { key: 'family', label: t('filters.colour'), options: COLOR_FAMILIES.map(v => [v, t(`families.${v}`)]) },
  { key: 'style', label: t('common.style'), options: STYLES.map(v => [v, t(`styles.${v}`)]) },
  { key: 'season', label: t('common.season'), options: SEASONS.map(v => [v, t(`seasons.${v}`)]) }
] as const)
</script>

<template>
  <div class="flex items-center gap-x-6 gap-y-1 overflow-x-auto md:gap-x-10">
    <label class="label relative flex h-11 shrink-0 cursor-pointer items-center gap-1" :class="model.typeId && 'underline underline-offset-[5px]'">
      <span>{{ categoryLabel ?? $t('filters.category') }}</span>
      <ChevronDown class="size-3" aria-hidden="true" />
      <select class="absolute inset-0 cursor-pointer opacity-0" :value="model.typeId ?? ''" :aria-label="$t('filters.category')" @change="set('typeId', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ $t('filters.allCategories') }}</option>
        <optgroup v-for="g in categoryGroups" :key="g.label" :label="g.label">
          <option v-for="x in g.options" :key="x.id" :value="x.id">{{ category(x.id, x.label) }}</option>
        </optgroup>
      </select>
    </label>
    <label v-for="f in filters" :key="f.key" class="label relative flex h-11 shrink-0 cursor-pointer items-center gap-1" :class="model[f.key] && 'underline underline-offset-[5px]'">
      <span>{{ model[f.key] ? f.options.find(o => o[0] === model[f.key])?.[1] : f.label }}</span>
      <ChevronDown class="size-3" aria-hidden="true" />
      <select class="absolute inset-0 cursor-pointer opacity-0" :value="model[f.key] ?? ''" :aria-label="f.label" @change="set(f.key, ($event.target as HTMLSelectElement).value)">
        <option value="">{{ $t('filters.all', { label: f.label }) }}</option>
        <option v-for="[v, l] in f.options" :key="v" :value="v">{{ l }}</option>
      </select>
    </label>
    <button v-if="active" type="button" class="link ml-auto shrink-0 text-mute" @click="model = {}">{{ $t('filters.reset') }}</button>
  </div>
</template>
