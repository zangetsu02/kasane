<script setup lang="ts">
import { X } from '@lucide/vue'
import type { GarmentDTO } from '~~/shared/types'
import { BODY_ORDER } from '~~/shared/domain'

// The outfit full screen, as large as the screen allows, with its garments named head to feet.
const props = defineProps<{ garments: GarmentDTO[], title?: string }>()
const emit = defineEmits<{ close: [] }>()
const { typeName } = useLabels()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
const named = computed(() => [...props.garments].sort((a, b) => BODY_ORDER.indexOf(a.slot!) - BODY_ORDER.indexOf(b.slot!)))
</script>

<template>
  <dialog
    ref="dialog"
    class="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/60"
    :aria-label="title ?? $t('common.outfit')"
    @close="emit('close')" @click.self="dialog?.close()"
  >
    <div class="flex h-full flex-col md:flex-row">
      <div class="flex min-h-0 flex-1 items-center justify-center bg-studio" @click.self="dialog?.close()">
        <OutfitStack :garments="garments" class="h-full max-h-full max-w-full" />
      </div>
      <aside class="flex shrink-0 flex-col gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:w-80 md:px-8 md:pt-8">
        <div class="flex items-center justify-between">
          <h2 class="label">{{ title ?? $t('common.outfit') }}</h2>
          <button type="button" class="grid size-11 place-items-center" :aria-label="$t('common.close')" @click="dialog?.close()"><X class="size-4" aria-hidden="true" /></button>
        </div>
        <ul class="flex gap-x-4 gap-y-1 overflow-x-auto md:flex-col">
          <li v-for="g in named" :key="g.id" class="shrink-0">
            <p class="label">{{ typeName(g) }}</p>
            <p v-if="g.name" class="text-mute">{{ g.name }}</p>
          </li>
        </ul>
        <slot />
      </aside>
    </div>
  </dialog>
</template>
