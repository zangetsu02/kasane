<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { FAMILY_LABELS, type ColorFamily } from '~~/shared/color'
import { FORMALITIES, FORMALITY_LABELS, SECTIONS, SECTION_LABELS, SEASONS, SEASON_LABELS, type Formality, type Season } from '~~/shared/domain'

export type Filters = { typeId?: string, family?: ColorFamily, formality?: Formality, season?: Season }
const model = defineModel<Filters>({ required: true })
const set = (k: keyof Filters, v: string) => (model.value = { ...model.value, [k]: v || undefined })
const active = computed(() => Object.values(model.value).some(Boolean))
const { types, bySection } = useGarmentTypes()
const { shows } = useSettings()
// Categories of the other gender are hidden, except the one currently filtered on.
const categoryGroups = computed(() => SECTIONS.map(s => ({ label: SECTION_LABELS[s], options: bySection.value[s].filter(t => shows(t.gender) || t.id === model.value.typeId) })))
const categoryLabel = computed(() => types.value.find(t => t.id === model.value.typeId)?.label)
const filters = [
  { key: 'family', label: 'Colore', options: Object.entries(FAMILY_LABELS) },
  { key: 'formality', label: 'Formalità', options: FORMALITIES.map(v => [v, FORMALITY_LABELS[v]]) },
  { key: 'season', label: 'Stagione', options: SEASONS.map(v => [v, SEASON_LABELS[v]]) }
] as const
</script>

<template>
  <div class="flex items-center gap-x-6 gap-y-1 overflow-x-auto md:gap-x-10">
    <label class="label relative flex h-11 shrink-0 cursor-pointer items-center gap-1" :class="model.typeId && 'underline underline-offset-[5px]'">
      <span>{{ categoryLabel ?? 'Categoria' }}</span>
      <ChevronDown class="size-3" aria-hidden="true" />
      <select class="absolute inset-0 cursor-pointer opacity-0" :value="model.typeId ?? ''" aria-label="Categoria" @change="set('typeId', ($event.target as HTMLSelectElement).value)">
        <option value="">Categoria: tutte</option>
        <optgroup v-for="g in categoryGroups" :key="g.label" :label="g.label">
          <option v-for="t in g.options" :key="t.id" :value="t.id">{{ t.label }}</option>
        </optgroup>
      </select>
    </label>
    <label v-for="f in filters" :key="f.key" class="label relative flex h-11 shrink-0 cursor-pointer items-center gap-1" :class="model[f.key] && 'underline underline-offset-[5px]'">
      <span>{{ model[f.key] ? f.options.find(o => o[0] === model[f.key])?.[1] : f.label }}</span>
      <ChevronDown class="size-3" aria-hidden="true" />
      <select class="absolute inset-0 cursor-pointer opacity-0" :value="model[f.key] ?? ''" :aria-label="f.label" @change="set(f.key, ($event.target as HTMLSelectElement).value)">
        <option value="">{{ f.label }}: tutti</option>
        <option v-for="[v, l] in f.options" :key="v" :value="v">{{ l }}</option>
      </select>
    </label>
    <button v-if="active" type="button" class="link ml-auto shrink-0 text-mute" @click="model = {}">Azzera</button>
  </div>
</template>
