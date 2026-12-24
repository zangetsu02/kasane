<script setup lang="ts">
import type { GarmentDTO } from '~~/server/utils/garments'
import { SLOT_LABELS, type Slot } from '~~/shared/domain'

const props = defineProps<{ slot: Slot, selected: string[] }>()
const emit = defineEmits<{ pick: [g: GarmentDTO], close: [] }>()
const { data } = await useFetch<GarmentDTO[]>('/api/garments', { query: { slot: props.slot }, default: () => [] })
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="m-auto max-h-[85dvh] w-[min(40rem,92vw)] rounded-2xl bg-stone-50 p-4 text-inherit backdrop:bg-black/50 dark:bg-stone-900" @close="emit('close')">
    <header class="mb-3 flex items-center justify-between">
      <h2 class="text-lg font-semibold">{{ SLOT_LABELS[slot] }}</h2>
      <button class="btn !px-3 !py-1.5" @click="dialog?.close()">Chiudi</button>
    </header>
    <p v-if="!data.length" class="py-8 text-center text-stone-500">Nessun capo in questo slot.</p>
    <div class="grid grid-cols-3 gap-3 sm:grid-cols-4">
      <button
        v-for="g in data" :key="g.id" type="button" class="rounded-xl text-left ring-2 ring-transparent"
        :class="selected.includes(g.id) && '!ring-stone-900 dark:!ring-stone-100'" @click="emit('pick', g); dialog?.close()"
      >
        <GarmentImage :garment="g" thumb class="aspect-square" />
        <span class="mt-1 block truncate text-xs">{{ g.name || g.typeLabel }}</span>
      </button>
    </div>
  </dialog>
</template>
