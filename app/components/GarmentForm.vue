<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import type { GarmentPatch } from '~~/shared/schemas'
import { FORMALITIES, FORMALITY_LABELS, SEASONS, SEASON_LABELS, SLOTS, SLOT_LABELS, type Formality, type Season, type Slot } from '~~/shared/domain'

const props = defineProps<{ garment: GarmentDTO, defaults?: { formality: Formality[], seasons: Season[] }, submitLabel: string, busy?: boolean, errors?: Record<string, string> }>()
const emit = defineEmits<{ save: [patch: GarmentPatch] }>()

const { bySlot, create } = useGarmentTypes()

const form = reactive({
  typeId: props.garment.typeId ?? '',
  name: props.garment.name ?? '',
  notes: props.garment.notes ?? '',
  colors: props.garment.colors.length ? props.garment.colors : [{ hex: '#808080', weight: 1 }],
  formality: props.garment.formality.length ? props.garment.formality : props.defaults?.formality ?? [],
  seasons: props.garment.seasons.length ? props.garment.seasons : props.defaults?.seasons ?? []
})

const formalityOptions = FORMALITIES.map(value => ({ value, label: FORMALITY_LABELS[value] }))
const seasonOptions = SEASONS.map(value => ({ value, label: SEASON_LABELS[value] }))

const newType = reactive({ open: false, slot: 'sopra_base' as Slot, label: '', error: '' })
async function addType() {
  try {
    const t = await create(newType.slot, newType.label)
    form.typeId = t.id
    Object.assign(newType, { open: false, label: '', error: '' })
  } catch (e: any) {
    newType.error = e?.data?.message ?? 'Non riuscito'
  }
}

function submit() {
  emit('save', {
    typeId: form.typeId || undefined,
    name: form.name.trim() || null,
    notes: form.notes.trim() || null,
    colors: form.colors,
    formality: form.formality,
    seasons: form.seasons
  })
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="submit">
    <div>
      <label for="type" class="mb-1.5 block text-sm font-medium">Tipo</label>
      <div class="flex gap-2">
        <select id="type" v-model="form.typeId" class="field">
          <option value="" disabled>Scegli…</option>
          <optgroup v-for="s in SLOTS" :key="s" :label="SLOT_LABELS[s]">
            <option v-for="t in bySlot[s]" :key="t.id" :value="t.id">{{ t.label }}</option>
          </optgroup>
        </select>
        <button type="button" class="btn shrink-0" @click="newType.open = !newType.open">+ Tipo</button>
      </div>
      <p v-if="errors?.typeId" class="mt-1 text-sm text-red-600">{{ errors.typeId }}</p>
      <div v-if="newType.open" class="mt-2 flex flex-wrap gap-2">
        <select v-model="newType.slot" class="field !w-auto" aria-label="Slot del nuovo tipo">
          <option v-for="s in SLOTS" :key="s" :value="s">{{ SLOT_LABELS[s] }}</option>
        </select>
        <input v-model="newType.label" class="field !w-40" placeholder="Es. Mocassini" aria-label="Nome del nuovo tipo">
        <button type="button" class="btn" :disabled="!newType.label.trim()" @click="addType">Aggiungi</button>
        <p v-if="newType.error" class="w-full text-sm text-red-600">{{ newType.error }}</p>
      </div>
    </div>

    <ColorEditor v-model="form.colors" />
    <p v-if="errors?.colors" class="-mt-3 text-sm text-red-600">{{ errors.colors }}</p>

    <div>
      <ChipGroup v-model="form.formality" :options="formalityOptions" label="Formalità" multiple />
      <p v-if="errors?.formality" class="mt-1 text-sm text-red-600">{{ errors.formality }}</p>
    </div>
    <div>
      <ChipGroup v-model="form.seasons" :options="seasonOptions" label="Stagione" multiple />
      <p v-if="errors?.seasons" class="mt-1 text-sm text-red-600">{{ errors.seasons }}</p>
    </div>

    <details class="text-sm">
      <summary class="cursor-pointer text-stone-500">Nome e note</summary>
      <div class="mt-3 space-y-3">
        <input v-model="form.name" class="field" placeholder="Nome (facoltativo)" aria-label="Nome">
        <textarea v-model="form.notes" class="field" rows="2" placeholder="Note" aria-label="Note" />
      </div>
    </details>

    <div class="flex flex-wrap gap-2">
      <button type="submit" class="btn btn-primary" :disabled="busy">{{ submitLabel }}</button>
      <slot name="actions" />
    </div>
  </form>
</template>
