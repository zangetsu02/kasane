import { SLOT_LABELS, type Season, type Slot, type Style } from '~~/shared/domain'
import { addGarment } from '~~/shared/outfit/validate'
import type { GarmentDTO, GenerateResult, ProposalDTO } from '~~/shared/types'

type Occasion = { style: Style, season: Season }
type Extra = { exclude?: string[], keep?: string[], avoid?: string[], swapSlot?: Slot }

/**
 * "Cosa mi metto": proposals for an occasion. Runs again whenever the occasion or the pins change;
 * `more` asks for proposals not shown yet, `keep` pins a garment, `swap` changes one garment of a proposal.
 */
export function useOutfitProposals(occasion: () => Occasion) {
  const pinned = ref<GarmentDTO[]>([])
  const result = ref<GenerateResult | null>(null)
  const busy = ref(false)
  // The garment tapped in a proposal: its actions show under that proposal.
  const selected = ref<{ key: string, garment: GarmentDTO } | null>(null)
  const swapNote = ref<string | null>(null)
  const savedKeys = ref<string[]>([])
  let shown: string[] = [] // every proposal key already on screen since the last fresh run
  let runs = 0

  const request = (extra: Extra = {}) =>
    $fetch<GenerateResult>('/api/outfits/generate', { method: 'POST', body: { ...occasion(), pinned: pinned.value.map(g => g.id), ...extra } })

  async function run(more = false) {
    if (!more) shown = []
    selected.value = null
    swapNote.value = null
    busy.value = true
    const ticket = ++runs
    try {
      const r = await request({ exclude: shown })
      if (ticket !== runs) return // a newer tap on the chips already asked again
      result.value = r
      shown.push(...r.proposals.map(p => p.key))
    } finally {
      busy.value = false
    }
  }
  watch([occasion, pinned], () => run(), { deep: true, immediate: true })

  const keep = (g: GarmentDTO) => (pinned.value = addGarment(pinned.value, g))
  const unpin = (id: string) => (pinned.value = pinned.value.filter(g => g.id !== id))

  // "Cambia solo questo": the rest of the outfit stays, the generator picks another garment for that place.
  async function swap(p: ProposalDTO, g: GarmentDTO) {
    swapNote.value = null
    busy.value = true
    try {
      const rest = p.garments.filter(x => x.id !== g.id).map(x => x.id)
      const r = await request({ keep: rest, avoid: [g.id], swapSlot: g.slot! })
      const current = result.value
      // Never the same outfit as another card already on screen.
      const onScreen = new Set(current?.proposals.map(x => x.key))
      const next = r.proposals.find(x => !onScreen.has(x.key))
      if (!next || !current) {
        swapNote.value = `Nessun’altra scelta per ${SLOT_LABELS[g.slot!].toLowerCase()} con questo stile e questa stagione`
        return
      }
      result.value = { ...current, proposals: current.proposals.map(x => x.key === p.key ? next : x) }
      shown.push(next.key)
      selected.value = null
    } finally {
      busy.value = false
    }
  }

  async function save(p: ProposalDTO) {
    await $fetch('/api/outfits', {
      method: 'POST',
      body: { origin: 'generated', ...occasion(), items: p.garments.map(g => ({ slot: g.slot, garmentId: g.id })) }
    })
    savedKeys.value.push(p.key)
  }

  const isSelected = (p: ProposalDTO, g: GarmentDTO) => selected.value?.key === p.key && selected.value.garment.id === g.id
  const toggleSelected = (p: ProposalDTO, g: GarmentDTO) => (selected.value = isSelected(p, g) ? null : { key: p.key, garment: g })

  return { pinned, result, busy, selected, swapNote, savedKeys, more: () => run(true), keep, unpin, swap, save, isSelected, toggleSelected }
}
