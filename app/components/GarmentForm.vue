<script setup lang="ts">
import { Loader2, Plus } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import type { GarmentPatch } from '~~/shared/schemas'
import { FITS, PATTERNS, STYLES, defaultStyles, SECTIONS, SEASONS, SLOTS, type Fit, type Pattern, type Season, type Slot } from '~~/shared/domain'

const props = defineProps<{ garment: GarmentDTO, defaults?: { seasons: Season[] }, submitLabel: string, busy?: boolean, errors?: Record<string, string> }>()
const emit = defineEmits<{ save: [patch: GarmentPatch] }>()

const { types, bySection, create } = useGarmentTypes()
const { shows } = useSettings()
const { t } = useI18n()
const { category } = useLabels()

const form = reactive({
  typeId: props.garment.typeId ?? '',
  name: props.garment.name ?? '',
  notes: props.garment.notes ?? '',
  colors: props.garment.colors.length ? props.garment.colors : [{ hex: '#808080', weight: 1 }],
  styles: props.garment.styles.length ? props.garment.styles : defaultStyles(props.garment.typeId),
  seasons: props.garment.seasons.length ? props.garment.seasons : props.defaults?.seasons ?? [],
  // One choice each, kept as a list for ChipGroup; empty until the owner or the AI picks.
  pattern: props.garment.pattern ? [props.garment.pattern] : [] as Pattern[],
  fit: props.garment.fit ? [props.garment.fit] : [] as Fit[]
})

// Picking a category fills its starting styles, unless the owner already changed them.
watch(() => form.typeId, (id, old) => {
  const untouched = !form.styles.length || [...form.styles].sort().join() === defaultStyles(old).sort().join()
  if (untouched) form.styles = defaultStyles(id)
})

const styleOptions = computed(() => STYLES.map(value => ({ value, label: t(`styles.${value}`) })))
const seasonOptions = computed(() => SEASONS.map(value => ({ value, label: t(`seasons.${value}`) })))
const patternOptions = computed(() => PATTERNS.map(value => ({ value, label: t(`patterns.${value}`) })))
const fitOptions = computed(() => FITS.map(value => ({ value, label: t(`fits.${value}`) })))
// The AI's picks stay marked while they are still on screen as it left them.
const aiMarked = computed(() => new Set(props.garment.suggested.filter(k =>
  k === 'typeId' ? form.typeId === props.garment.typeId : k === 'pattern' ? form.pattern[0] === props.garment.pattern : form.fit[0] === props.garment.fit)))
// The fit only means something for what is worn on the legs.
const isBottom = computed(() => types.value.find(t => t.id === form.typeId)?.slot === 'bottom')

// The other gender's categories are hidden, but never the one this garment already has.
const groups = computed(() => SECTIONS.map(s => ({ section: s, types: bySection.value[s].filter(t => shows(t.gender) || t.id === form.typeId) })))

const newType = reactive({ open: false, slot: 'top' as Slot, label: '', error: '' })
async function addType() {
  try {
    const t = await create(newType.slot, newType.label)
    form.typeId = t.id
    Object.assign(newType, { open: false, label: '', error: '' })
  } catch (e) {
    newType.error = apiError(e, t, t('form.addFailed')).message
  }
}

function submit() {
  emit('save', {
    typeId: form.typeId || undefined,
    name: form.name.trim() || null,
    notes: form.notes.trim() || null,
    colors: form.colors,
    styles: form.styles,
    seasons: form.seasons,
    pattern: form.pattern[0] ?? null,
    fit: isBottom.value ? form.fit[0] ?? null : null
  })
}
</script>

<template>
  <form class="space-y-7" @submit.prevent="submit">
    <p v-if="aiMarked.size" class="text-mute">{{ $t('form.aiHint') }}</p>
    <div>
      <label for="type" class="label block text-mute">{{ $t('form.category') }}<AiTag v-if="aiMarked.has('typeId')" /></label>
      <div class="flex items-end gap-4">
        <select id="type" v-model="form.typeId" class="field">
          <option value="" disabled>{{ $t('form.choose') }}</option>
          <optgroup v-for="g in groups" :key="g.section" :label="$t(`sections.${g.section}`)">
            <option v-for="x in g.types" :key="x.id" :value="x.id">{{ category(x.id, x.label) }}</option>
          </optgroup>
        </select>
        <button type="button" class="link shrink-0" :aria-expanded="newType.open" @click="newType.open = !newType.open">{{ $t('form.newCategory') }}</button>
      </div>
      <p v-if="errors?.typeId" class="pt-1.5 text-alert">{{ errors.typeId }}</p>
      <div v-if="newType.open" class="mt-3 flex flex-wrap items-end gap-4 bg-ground p-4">
        <input v-model="newType.label" class="field !w-44" :placeholder="$t('form.newCategoryPlaceholder')" :aria-label="$t('form.newCategoryName')">
        <label class="flex flex-col">
          <span class="label text-mute">{{ $t('form.slot') }}</span>
          <select v-model="newType.slot" class="field !w-auto">
            <option v-for="s in SLOTS" :key="s" :value="s">{{ $t(`slots.${s}`) }}</option>
          </select>
        </label>
        <button type="button" class="btn" :disabled="!newType.label.trim()" @click="addType">{{ $t('common.add') }}</button>
        <p v-if="newType.error" class="w-full text-alert">{{ newType.error }}</p>
      </div>
    </div>

    <div>
      <ColorEditor v-model="form.colors" />
      <p v-if="errors?.colors" class="pt-1.5 text-alert">{{ errors.colors }}</p>
    </div>
    <div>
      <ChipGroup v-model="form.styles" :options="styleOptions" :label="$t('common.style')" multiple />
      <p v-if="errors?.styles" class="pt-1.5 text-alert">{{ errors.styles }}</p>
    </div>
    <div>
      <ChipGroup v-model="form.seasons" :options="seasonOptions" :label="$t('common.season')" multiple />
      <p v-if="errors?.seasons" class="pt-1.5 text-alert">{{ errors.seasons }}</p>
    </div>
    <ChipGroup v-model="form.pattern" :options="patternOptions" :label="$t('form.pattern')" optional>
      <template #legend><AiTag v-if="aiMarked.has('pattern')" /></template>
    </ChipGroup>
    <ChipGroup v-if="isBottom" v-model="form.fit" :options="fitOptions" :label="$t('form.fit')" optional>
      <template #legend><AiTag v-if="aiMarked.has('fit')" /></template>
    </ChipGroup>

    <details class="group">
      <summary class="link cursor-pointer list-none"><Plus class="size-3.5 transition-transform group-open:rotate-45" aria-hidden="true" />{{ $t('form.nameAndNotes') }}</summary>
      <div class="space-y-4 pt-2">
        <input v-model="form.name" class="field" :placeholder="$t('common.optionalName')" :aria-label="$t('form.name')">
        <textarea v-model="form.notes" class="field resize-none" rows="2" :placeholder="$t('form.notes')" :aria-label="$t('form.notes')" />
      </div>
    </details>

    <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <button type="submit" class="btn btn-primary sm:min-w-44" :disabled="busy" :aria-busy="busy"><Loader2 v-if="busy" class="size-3.5 animate-spin" aria-hidden="true" />{{ submitLabel }}</button>
      <slot name="actions" />
    </div>
  </form>
</template>
