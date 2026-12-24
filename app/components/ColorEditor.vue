<script setup lang="ts">
import type { GarmentColor } from '~~/shared/domain'
import { colorFamily, FAMILY_LABELS } from '~~/shared/color'

const model = defineModel<GarmentColor[]>({ required: true })

// Weights always sum to 1: a new colour takes an equal share, removing one renormalises the rest.
function add() {
  const n = model.value.length + 1
  model.value = [...model.value.map(c => ({ ...c, weight: c.weight * (n - 1) / n })), { hex: '#808080', weight: 1 / n }]
}
function remove(i: number) {
  const rest = model.value.filter((_, j) => j !== i)
  const total = rest.reduce((s, c) => s + c.weight, 0) || 1
  model.value = rest.map(c => ({ ...c, weight: c.weight / total }))
}
function setHex(i: number, hex: string) {
  model.value = model.value.map((c, j) => j === i ? { ...c, hex } : c)
}
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-sm font-medium">Colori</legend>
    <div class="flex flex-wrap items-center gap-3">
      <div v-for="(c, i) in model" :key="i" class="flex items-center gap-1.5">
        <label class="relative">
          <span class="sr-only">Colore {{ i + 1 }}</span>
          <input type="color" :value="c.hex" class="size-9 cursor-pointer rounded-full border-0 bg-transparent p-0" @input="setHex(i, ($event.target as HTMLInputElement).value)">
        </label>
        <span class="text-xs text-stone-500">{{ FAMILY_LABELS[colorFamily(c.hex)] }} · {{ Math.round(c.weight * 100) }}%</span>
        <button v-if="model.length > 1" type="button" class="text-stone-400 hover:text-red-600" :aria-label="`Rimuovi colore ${i + 1}`" @click="remove(i)">×</button>
      </div>
      <button v-if="model.length < 3" type="button" class="btn !px-3 !py-1.5" @click="add">+ Colore</button>
    </div>
  </fieldset>
</template>
