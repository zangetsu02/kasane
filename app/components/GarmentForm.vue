<script setup lang="ts">
import { Plus } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import type { GarmentPatch } from '~~/shared/schemas'
import { STYLES, defaultStyles, SECTIONS, SEASONS, SLOTS, type Season, type Slot } from '~~/shared/domain'

const props = defineProps<{ garment: GarmentDTO, defaults?: { seasons: Season[] }, submitLabel: string, busy?: boolean, errors?: Record<string, string> }>()
const emit = defineEmits<{ save: [patch: GarmentPatch] }>()

const { bySection, create } = useGarmentTypes()
const { shows } = useSettings()
const { t } = useI18n()
const { category } = useLabels()

const form = reactive({
  typeId: props.garment.typeId ?? '',
  name: props.garment.name ?? '',
  notes: props.garment.notes ?? '',
  colors: props.garment.colors.length ? props.garment.colors : [{ hex: '#808080', weight: 1 }],
  styles: props.garment.styles.length ? props.garment.styles : defaultStyles(props.garment.typeId),
  seasons: props.garment.seasons.length ? props.garment.seasons : props.defaults?.seasons ?? []
})

// Picking a category fills its starting styles, unless the owner already changed them.
watch(() => form.typeId, (id, old) => {
  const untouched = !form.styles.length || [...form.styles].sort().join() === defaultStyles(old).sort().join()
  if (untouched) form.styles = defaultStyles(id)
})

const styleOptions = computed(() => STYLES.map(value => ({ value, label: t(`styles.${value}`) })))
const seasonOptions = computed(() => SEASONS.map(value => ({ value, label: t(`seasons.${value}`) })))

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
    seasons: form.seasons
  })
}
</script>

<template>
  <form class="space-y-7" @submit.prevent="submit">
    <div>
      <label for="type" class="label block text-mute">{{ $t('form.category') }}</label>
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

    <details class="group">
      <summary class="link cursor-pointer list-none"><Plus class="size-3.5 transition-transform group-open:rotate-45" aria-hidden="true" />{{ $t('form.nameAndNotes') }}</summary>
      <div class="space-y-4 pt-2">
        <input v-model="form.name" class="field" :placeholder="$t('common.optionalName')" :aria-label="$t('form.name')">
        <textarea v-model="form.notes" class="field resize-none" rows="2" :placeholder="$t('form.notes')" :aria-label="$t('form.notes')" />
      </div>
    </details>

    <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <button type="submit" class="btn btn-primary sm:min-w-44" :disabled="busy">{{ submitLabel }}</button>
      <slot name="actions" />
    </div>
  </form>
</template>
