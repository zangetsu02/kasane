<script setup lang="ts" generic="T extends string">
const props = defineProps<{ options: { value: T, label: string }[], label: string, multiple?: boolean }>()
const model = defineModel<T[]>({ required: true })

function toggle(v: T) {
  if (!props.multiple) return (model.value = [v])
  model.value = model.value.includes(v) ? model.value.filter(x => x !== v) : [...model.value, v]
}
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-sm font-medium">{{ label }}</legend>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        :aria-pressed="model.includes(o.value)"
        class="rounded-full border px-3 py-1.5 text-sm transition"
        :class="model.includes(o.value)
          ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
          : 'border-stone-300 hover:border-stone-500 dark:border-stone-700'"
        @click="toggle(o.value)"
      >
        {{ o.label }}
      </button>
    </div>
  </fieldset>
</template>
