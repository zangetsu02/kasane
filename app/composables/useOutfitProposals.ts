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
  const swapping = ref<string | null>(null) // key of the card whose garment is being changed
  // A failed request, said plainly, with the action that tries it again.
  const error = ref<{ message: string, retry: () => void } | null>(null)
  let shown: string[] = [] // every proposal key already on screen since the last fresh run
  let runs = 0

  const request = (extra: Extra = {}) =>
    $fetch<GenerateResult>('/api/outfits/generate', { method: 'POST', body: { ...occasion(), pinned: pinned.value.map(g => g.id), ...extra } })

  // hold: the card that stays where it is ("Tienilo"); the other proposals are asked again around it.
  async function run(more = false, hold?: ProposalDTO) {
    if (!more) shown = []
    selected.value = null
    swapNote.value = null
    error.value = null
    busy.value = true
    const ticket = ++runs
    try {
      const r = await request({ exclude: hold ? [hold.key] : shown })
      if (ticket !== runs) return // a newer tap on the chips already asked again
      result.value = hold ? { ...r, proposals: around(hold, r.proposals) } : r
      shown.push(...result.value.proposals.map(p => p.key))
    } catch {
      if (ticket === runs) error.value = { message: 'Non sono riuscito a preparare le proposte.', retry: () => run(more, hold) }
    } finally {
      if (ticket === runs) busy.value = false
    }
  }
  // The held card at its old place among the new ones, the count unchanged.
  function around(hold: ProposalDTO, fresh: ProposalDTO[]): ProposalDTO[] {
    const at = Math.max(0, result.value?.proposals.findIndex(x => x.key === hold.key) ?? 0)
    const others = fresh.filter(x => x.key !== hold.key).slice(0, Math.max(0, fresh.length - 1))
    others.splice(at, 0, hold)
    return others
  }
  // A pin made by "Tienilo" keeps its card: the watcher hands it over instead of starting over.
  let holding: ProposalDTO | undefined
  watch([occasion, pinned], () => { const hold = holding; holding = undefined; run(false, hold) }, { deep: true, immediate: true })

  const keep = (g: GarmentDTO, from?: ProposalDTO) => {
    holding = from
    pinned.value = addGarment(pinned.value, g)
  }
  const unpin = (id: string) => (pinned.value = pinned.value.filter(g => g.id !== id))

  // "Cambia solo questo": the rest of the outfit stays, the generator picks another garment for that place.
  async function swap(p: ProposalDTO, g: GarmentDTO) {
    swapNote.value = null
    error.value = null
    swapping.value = p.key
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
    } catch {
      error.value = { message: 'Non sono riuscito a cambiare il capo.', retry: () => swap(p, g) }
    } finally {
      swapping.value = null
      busy.value = false
    }
  }

  async function save(p: ProposalDTO) {
    error.value = null
    try {
      await $fetch('/api/outfits', {
        method: 'POST',
        body: { origin: 'generated', ...occasion(), items: p.garments.map(g => ({ slot: g.slot, garmentId: g.id })) }
      })
      savedKeys.value.push(p.key)
    } catch {
      error.value = { message: 'Non sono riuscito a salvare l’outfit.', retry: () => save(p) }
    }
  }

  const selectedIn = (p: ProposalDTO) => selected.value?.key === p.key ? selected.value.garment : null
  const toggleSelected = (p: ProposalDTO, id: string) => {
    const g = p.garments.find(x => x.id === id)
    selected.value = !g || selectedIn(p)?.id === id ? null : { key: p.key, garment: g }
  }

  return { pinned, result, busy, selected, swapNote, swapping, error, savedKeys, more: () => run(true), keep, unpin, swap, save, selectedIn, toggleSelected }
}
