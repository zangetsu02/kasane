<script setup lang="ts">
import { X } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import type { Slot } from '~~/shared/domain'

const props = defineProps<{ garmentSlot: Slot, selected: string[] }>()
const emit = defineEmits<{ pick: [g: GarmentDTO], close: [] }>()
const { data } = await useFetch<GarmentDTO[]>('/api/garments', { query: { slot: props.garmentSlot }, default: () => [] })
const dialog = ref<HTMLDialogElement>()
const { typeName } = useLabels()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    class="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/40
      md:m-auto md:h-auto md:max-h-[85dvh] md:w-[min(56rem,92vw)]"
    @close="emit('close')"
  >
    <header class="sticky top-0 z-10 flex items-center justify-between bg-paper px-4 py-2 md:px-6">
      <h2 class="label">{{ $t(`slots.${garmentSlot}`) }}</h2>
      <button class="grid size-11 place-items-center" :aria-label="$t('common.close')" @click="dialog?.close()"><X class="size-4" aria-hidden="true" /></button>
    </header>
    <div v-if="!data.length" class="flex flex-col items-center gap-5 py-24">
      <p class="label">{{ $t('picker.empty') }}</p>
      <NuxtLink to="/carica" class="btn">{{ $t('picker.upload') }}</NuxtLink>
    </div>
    <div class="grid grid-cols-2 gap-0.5 sm:grid-cols-3 md:grid-cols-4">
      <button
        v-for="g in data" :key="g.id" type="button" class="relative text-left"
        :aria-pressed="selected.includes(g.id)" @click="emit('pick', g); dialog?.close()"
      >
        <GarmentImage :garment="g" thumb class="aspect-[3/4]" />
        <span v-if="selected.includes(g.id)" class="label absolute left-2 top-2 bg-ink px-1.5 text-paper">{{ $t('picker.chosen') }}</span>
        <span class="flex items-center justify-between gap-2 px-2 pb-3 pt-2">
          <span class="label truncate">{{ g.name || typeName(g) }}</span>
          <span class="flex shrink-0 gap-[3px]"><span v-for="c in g.colors" :key="c.hex" class="size-2.5 border border-black/15" :style="{ background: c.hex }" /></span>
        </span>
      </button>
    </div>
  </dialog>
</template>
