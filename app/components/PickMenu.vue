<script setup lang="ts" generic="T extends string">
import { Check, ChevronDown } from '@lucide/vue'

// A word that opens a list of choices, in place of the browser's own dropdown:
// under the word on the PC, a sheet from the bottom on the phone.
export type PickGroup<V> = { label?: string, options: { value: V, label: string }[] }
const props = defineProps<{ label: string, groups: PickGroup<T>[], allLabel?: string }>()
const model = defineModel<T | undefined>()
const slots = defineSlots<{ trigger?: () => unknown }>()

const open = ref(false)
const root = useTemplateRef('root')
const trigger = useTemplateRef('trigger')
const panel = useTemplateRef('panel')
const id = useId()
const chosen = computed(() => props.groups.flatMap(g => g.options).find(o => o.value === model.value))

function pick(v: T | undefined) {
  model.value = v
  close()
}
function close(refocus = true) {
  open.value = false
  if (refocus) trigger.value?.focus()
}
async function toggle() {
  open.value = !open.value
  if (!open.value) return
  await nextTick()
  // Start on the current choice, so the keyboard and screen readers land where the owner is.
  ;(panel.value?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? panel.value?.querySelector<HTMLElement>('button'))?.focus()
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
const onPointer = (e: PointerEvent) => { if (!root.value?.contains(e.target as Node)) close(false) }
function listen(on: boolean) {
  if (on) {
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
  } else {
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('pointerdown', onPointer)
  }
}
watch(open, listen)
onBeforeUnmount(() => listen(false))
</script>

<template>
  <div ref="root" class="relative shrink-0">
    <button
      ref="trigger" type="button" class="label flex h-11 items-center gap-1 underline-offset-[5px]" :class="chosen && 'underline'"
      :aria-expanded="open" :aria-controls="id" @click="toggle"
    >
      <slot v-if="slots.trigger" name="trigger" />
      <template v-else>{{ chosen?.label ?? label }}<ChevronDown class="size-3 transition-transform" :class="open && 'rotate-180'" aria-hidden="true" /></template>
    </button>
    <template v-if="open">
      <div class="fixed inset-0 z-40 bg-ink/20 md:hidden" aria-hidden="true" @click="close(false)" />
      <div
        :id="id" ref="panel" role="group" :aria-label="label"
        class="fixed inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-y-auto border-t border-ink bg-paper pb-[env(safe-area-inset-bottom)]
          md:absolute md:inset-x-auto md:bottom-auto md:left-0 md:top-full md:z-30 md:max-h-[24rem] md:w-64 md:border md:pb-0"
      >
        <div class="flex items-center justify-between border-b border-line px-4 md:hidden">
          <p class="label text-mute">{{ label }}</p>
          <button type="button" class="link" @click="close()">{{ $t('common.close') }}</button>
        </div>
        <button v-if="allLabel" type="button" class="flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left hover:bg-ground" :aria-pressed="model === undefined" @click="pick(undefined)">
          <span :class="model !== undefined && 'text-mute'">{{ allLabel }}</span><Check v-if="model === undefined" class="size-3.5" aria-hidden="true" />
        </button>
        <template v-for="(g, i) in groups" :key="g.label ?? i">
          <p v-if="g.label" class="label border-t border-line px-4 pb-1 pt-4 text-mute">{{ g.label }}</p>
          <button
            v-for="o in g.options" :key="o.value" type="button" class="flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left hover:bg-ground"
            :aria-pressed="model === o.value" @click="pick(o.value)"
          >
            <span>{{ o.label }}</span><Check v-if="model === o.value" class="size-3.5" aria-hidden="true" />
          </button>
        </template>
      </div>
    </template>
  </div>
</template>
