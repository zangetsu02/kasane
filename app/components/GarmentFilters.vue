<script setup lang="ts">
import { FAMILY_LABELS, type ColorFamily } from '~~/shared/color'
import { FORMALITIES, FORMALITY_LABELS, SEASONS, SEASON_LABELS, SLOTS, SLOT_LABELS, type Formality, type Season, type Slot } from '~~/shared/domain'

export type Filters = { slot?: Slot, family?: ColorFamily, formality?: Formality, season?: Season }
const model = defineModel<Filters>({ required: true })
const set = <K extends keyof Filters>(k: K, v: string) => (model.value = { ...model.value, [k]: v || undefined })
const families = Object.entries(FAMILY_LABELS) as [ColorFamily, string][]
const active = computed(() => Object.values(model.value).some(Boolean))
</script>

<template>
  <div class="flex gap-2 overflow-x-auto pb-1 [&>select]:!w-auto [&>select]:shrink-0">
    <select class="field" :value="model.slot ?? ''" aria-label="Slot" @change="set('slot', ($event.target as HTMLSelectElement).value)">
      <option value="">Tutti gli slot</option>
      <option v-for="s in SLOTS" :key="s" :value="s">{{ SLOT_LABELS[s] }}</option>
    </select>
    <select class="field" :value="model.family ?? ''" aria-label="Colore" @change="set('family', ($event.target as HTMLSelectElement).value)">
      <option value="">Tutti i colori</option>
      <option v-for="[f, l] in families" :key="f" :value="f">{{ l }}</option>
    </select>
    <select class="field" :value="model.formality ?? ''" aria-label="Formalità" @change="set('formality', ($event.target as HTMLSelectElement).value)">
      <option value="">Ogni formalità</option>
      <option v-for="f in FORMALITIES" :key="f" :value="f">{{ FORMALITY_LABELS[f] }}</option>
    </select>
    <select class="field" :value="model.season ?? ''" aria-label="Stagione" @change="set('season', ($event.target as HTMLSelectElement).value)">
      <option value="">Ogni stagione</option>
      <option v-for="s in SEASONS" :key="s" :value="s">{{ SEASON_LABELS[s] }}</option>
    </select>
    <button v-if="active" type="button" class="btn shrink-0 !py-2" @click="model = {}">Azzera</button>
  </div>
</template>
