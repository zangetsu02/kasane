<script setup lang="ts" generic="T extends string">
// Choices are underlined words, never filled boxes: black fills are reserved for actions.
// `optional`: a single choice that can be taken back by picking it again.
// `hideLabel`: the label is already a visible heading next to the group, so it stays for screen readers only.
const props = defineProps<{ options: { value: T, label: string }[], label: string, multiple?: boolean, optional?: boolean, hideLabel?: boolean }>()
const model = defineModel<T[]>({ required: true })

function toggle(v: T) {
  if (!props.multiple) return (model.value = props.optional && model.value.includes(v) ? [] : [v])
  model.value = model.value.includes(v) ? model.value.filter(x => x !== v) : [...model.value, v]
}
</script>

<template>
  <fieldset>
    <legend class="label pb-2 text-mute" :class="hideLabel && 'sr-only'">{{ label }}<slot name="legend" /></legend>
    <div class="flex flex-wrap gap-x-3 md:gap-x-6">
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        :aria-pressed="model.includes(o.value)"
        class="label min-h-11 min-w-11 transition-colors"
        :class="model.includes(o.value) ? 'underline underline-offset-[6px]' : 'text-mute hover:text-ink'"
        @click="toggle(o.value)"
      >
        {{ o.label }}
      </button>
    </div>
  </fieldset>
</template>
