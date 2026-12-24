<script setup lang="ts">
import { X } from '@lucide/vue'
import type { GarmentDTO } from '~~/server/utils/garments'
import { SLOT_LABELS, type Formality, type Season, type Slot } from '~~/shared/domain'
import { validateOutfit } from '~~/shared/outfit/validate'

const props = defineProps<{ initial?: GarmentDTO[], name?: string | null, formality?: Formality | null, season?: Season | null, busy?: boolean }>()
const emit = defineEmits<{ save: [body: { name: string | null, items: { slot: Slot, garmentId: string }[] }] }>()

const picked = ref<GarmentDTO[]>([...(props.initial ?? [])])
const name = ref(props.name ?? '')
const picking = ref<Slot | null>(null)

const BODY_ORDER: Slot[] = ['testa', 'capospalla', 'sopra_strato', 'sopra_base', 'sotto', 'piedi', 'accessori']
const rows = computed(() => BODY_ORDER.map(slot => ({ slot, garments: picked.value.filter(g => g.slot === slot) })))
const check = computed(() => validateOutfit(picked.value.map(g => ({ slot: g.slot!, garmentId: g.id }))))
const reason = computed(() => check.value.missing.length ? `Manca: ${check.value.missing.map(s => SLOT_LABELS[s]).join(', ')}` : '')

function pick(g: GarmentDTO) {
  picked.value = g.slot === 'accessori'
    ? picked.value.some(x => x.id === g.id) ? picked.value : [...picked.value, g]
    : [...picked.value.filter(x => x.slot !== g.slot), g]
}
const removeGarment = (id: string) => (picked.value = picked.value.filter(g => g.id !== id))
const save = () => emit('save', { name: name.value.trim() || null, items: picked.value.map(g => ({ slot: g.slot!, garmentId: g.id })) })
</script>

<template>
  <div class="grid gap-6 md:grid-cols-[1fr_16rem]">
    <ul class="space-y-2">
      <li v-for="r in rows" :key="r.slot" class="flex items-center gap-3 rounded-xl border border-stone-200 p-2 dark:border-stone-800">
        <span class="w-24 shrink-0 text-sm font-medium">{{ SLOT_LABELS[r.slot] }}</span>
        <div class="flex flex-1 flex-wrap gap-2">
          <div v-for="g in r.garments" :key="g.id" class="relative">
            <GarmentImage :garment="g" thumb class="size-16" />
            <button type="button" class="absolute -right-1 -top-1 rounded-full bg-stone-900 p-0.5 text-white dark:bg-stone-100 dark:text-stone-900" :aria-label="`Togli ${g.typeLabel}`" @click="removeGarment(g.id)">
              <X class="size-3" aria-hidden="true" />
            </button>
          </div>
        </div>
        <button type="button" class="btn !px-3 !py-1.5" @click="picking = r.slot">{{ r.garments.length && r.slot !== 'accessori' ? 'Cambia' : 'Scegli' }}</button>
      </li>
    </ul>
    <aside class="space-y-3">
      <OutfitStack v-if="picked.length" :garments="picked" />
      <input v-model="name" class="field" placeholder="Nome (facoltativo)" aria-label="Nome dell’outfit">
      <button class="btn btn-primary w-full" :disabled="!check.ok || busy" @click="save">Salva outfit</button>
      <p v-if="reason" class="text-sm text-stone-500">{{ reason }}</p>
    </aside>
    <SlotPicker v-if="picking" :slot="picking" :selected="picked.map(g => g.id)" @pick="pick" @close="picking = null" />
  </div>
</template>
