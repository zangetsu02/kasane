<script setup lang="ts">
import { Plus, X } from '@lucide/vue'
import type { GarmentColor } from '~~/shared/domain'
import { colorFamily } from '~~/shared/color'

const model = defineModel<GarmentColor[]>({ required: true })
const { percent } = useLabels()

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
    <legend class="label pb-2 text-mute">{{ $t('colours.legend') }}</legend>
    <ul class="divide-y divide-line border-y border-line">
      <li v-for="(c, i) in model" :key="i" class="flex min-h-12 items-center gap-3">
        <!-- 44px to tap, the swatch itself stays the garment's 28px sample. -->
        <label class="relative -ml-2 grid size-11 shrink-0 cursor-pointer place-items-center">
          <span class="size-7 border border-black/15" :style="{ background: c.hex }" aria-hidden="true" />
          <span class="sr-only">{{ $t('colours.nth', { n: i + 1 }) }}</span>
          <input type="color" :value="c.hex" class="absolute inset-0 cursor-pointer opacity-0" @input="setHex(i, ($event.target as HTMLInputElement).value)">
        </label>
        <span class="label flex-1">{{ $t(`families.${colorFamily(c.hex)}`) }}</span>
        <span class="label text-mute">{{ percent(c.weight) }}</span>
        <button v-if="model.length > 1" type="button" class="grid size-11 place-items-center text-mute hover:text-alert" :aria-label="$t('colours.remove', { n: i + 1 })" @click="remove(i)">
          <X class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <button v-if="model.length < 3" type="button" class="link" @click="add"><Plus class="size-3.5" aria-hidden="true" />{{ $t('colours.add') }}</button>
  </fieldset>
</template>
