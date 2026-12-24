import type { Slot } from '../domain'

// How much of the look a garment makes: a coat is most of it, shoes a detail.
export const SLOT_WEIGHT: Record<Slot, number> = { dress: 1.4, outerwear: 1, layer: 0.9, top: 0.8, bottom: 0.8, feet: 0.3, head: 0.25, accessories: 0.15 }

// What still shows of a garment worn under others: a tee under a sweatshirt is a collar and a hem.
const UNDER_ONE = 0.45
const UNDER_TWO = 0.25
const LAYER_UNDER_COAT = 0.6

/** The share of the look a garment carries in this outfit: its slot weight, less what the layers over it hide. */
export function visibleWeight(g: { slot: Slot }, outfit: { slot: Slot }[]): number {
  const has = (s: Slot) => outfit.some(x => x.slot === s)
  const base = SLOT_WEIGHT[g.slot]
  if (g.slot === 'top') {
    const over = Number(has('layer')) + Number(has('outerwear'))
    return base * (over === 2 ? UNDER_TWO : over === 1 ? UNDER_ONE : 1)
  }
  return g.slot === 'layer' && has('outerwear') ? base * LAYER_UNDER_COAT : base
}
