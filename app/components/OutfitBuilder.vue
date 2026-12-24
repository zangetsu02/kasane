<script setup lang="ts">
import type { GarmentDTO } from '~~/shared/types'
import { BODY_ORDER, type Style, type Season, type Slot } from '~~/shared/domain'
import { addGarment, validateOutfit } from '~~/shared/outfit/validate'

const props = defineProps<{ initial?: GarmentDTO[], name?: string | null, style?: Style | null, season?: Season | null, busy?: boolean }>()
const emit = defineEmits<{ save: [body: { name: string | null, items: { slot: Slot, garmentId: string }[] }] }>()

const picked = ref<GarmentDTO[]>([...(props.initial ?? [])])
const name = ref(props.name ?? '')
const picking = ref<Slot | null>(null)

const { settings } = useSettings()
const { t } = useI18n()
const { typeName } = useLabels()
// A men-only wardrobe has no dresses: hide that row unless an outfit already has one.
const rows = computed(() => BODY_ORDER
  .filter(slot => slot !== 'dress' || settings.value.gender !== 'men' || picked.value.some(g => g.slot === 'dress'))
  .map(slot => ({ slot, garments: picked.value.filter(g => g.slot === slot) })))
const check = computed(() => validateOutfit(picked.value.map(g => ({ slot: g.slot!, garmentId: g.id }))))
const reason = computed(() => check.value.missing.length ? t('builder.missing', { slots: check.value.missing.map(s => t(`slots.${s}`)).join(', ') }) : '')

const pick = (g: GarmentDTO) => (picked.value = addGarment(picked.value, g))
const removeGarment = (id: string) => (picked.value = picked.value.filter(g => g.id !== id))
const save = () => emit('save', { name: name.value.trim() || null, items: picked.value.map(g => ({ slot: g.slot!, garmentId: g.id })) })
</script>

<template>
  <div class="grid gap-8 md:grid-cols-[minmax(0,1fr)_22rem] md:gap-16">
    <ul class="divide-y divide-line border-y border-line">
      <li v-for="r in rows" :key="r.slot" class="flex min-h-20 items-center gap-4 py-2">
        <span class="label w-20 shrink-0 md:w-40">{{ $t(`slots.${r.slot}`) }}</span>
        <div class="flex flex-1 flex-wrap gap-0.5">
          <div v-for="g in r.garments" :key="g.id" class="flex flex-col items-start">
            <GarmentImage :garment="g" thumb class="h-24 w-20 md:h-28 md:w-[5.5rem]" />
            <button type="button" class="link text-mute" :aria-label="$t('common.removeGarment', { type: typeName(g) })" @click="removeGarment(g.id)">{{ $t('common.remove') }}</button>
          </div>
        </div>
        <button type="button" class="link shrink-0 px-2" @click="picking = r.slot">{{ r.garments.length && r.slot !== 'accessories' ? $t('builder.change') : $t('builder.choose') }}</button>
      </li>
    </ul>
    <aside class="space-y-5 md:sticky md:top-6 md:self-start">
      <OutfitStack v-if="picked.length" :garments="picked" />
      <div v-else class="grid aspect-[3/4] place-items-center bg-studio"><span class="label text-mute">{{ $t('builder.empty') }}</span></div>
      <input v-model="name" class="field" :placeholder="$t('common.optionalName')" :aria-label="$t('builder.name')">
      <button class="btn btn-primary w-full" :disabled="!check.ok || busy" @click="save">{{ $t('builder.save') }}</button>
      <p v-if="reason" class="label text-mute">{{ reason }}</p>
    </aside>
    <SlotPicker v-if="picking" :garment-slot="picking" :selected="picked.map(g => g.id)" @pick="pick" @close="picking = null" />
  </div>
</template>
