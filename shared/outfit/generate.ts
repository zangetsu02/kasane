import { SLOTS, nearStyle, stylesMeet, type Style, type GarmentColor, type Season, type Slot } from '../domain'
import { mulberry32 } from '../random'
import { scoreOutfit } from './score'

export type OutfitGarment = { id: string, slot: Slot, colors: GarmentColor[], styles: Style[], seasons: Season[], typeId: string }
export type Occasion = { style: Style, season: Season }
// "Cambia solo questo": keep = the rest of the outfit (fixed, but still style-checked, unlike the owner's pins),
// avoid = the garment being replaced (wins over a pin), swapSlot = the only place a new garment may go.
export type GenerateOptions = { pinned?: string[], keep?: string[], avoid?: string[], swapSlot?: Slot, exclude?: string[], count?: number, seed?: number, blazerTypeIds?: string[] }
export type Proposal = { garmentIds: string[], score: number }

const MAX_COMBINATIONS = 20_000
const EXACT_STYLE_BONUS = 2.25 // an outfit all in the chosen style, scaled by the share of garments in it

type Rule = 'required' | 'optional' | 'never' | 'pinned-only'
function slotRules({ style, season }: Occasion): Record<Slot, Rule> {
  return {
    testa: 'pinned-only',
    accessori: 'pinned-only',
    intero: 'pinned-only', // handled with top and bottom as the body, see bodyChoice
    sopra_base: 'required',
    sotto: 'required',
    piedi: 'required',
    sopra_strato: season === 'caldo' ? 'never' : 'optional',
    capospalla: season === 'freddo' ? 'required' : season === 'mezza' || style === 'elegante' || style === 'minimal' ? 'optional' : 'never'
  }
}

export const proposalKey = (ids: string[]) => [...ids].sort().join(',')

// An option is the garments one choice adds (empty = skip the slot); a choice lists its options.
type Option = OutfitGarment[]
type Choice = Option[]

/** Who is fixed and who fits: everything the steps below ask about a garment. */
type Selection = {
  occasion: Occasion
  swap?: Slot
  /** The owner's pins: kept whatever their style. */
  pinned: Set<string>
  /** Pins plus the garments kept while swapping one. */
  held: Set<string>
  heatOuterwear: Set<string>
  wardrobe: OutfitGarment[]
  pinOf: (slot: Slot) => OutfitGarment | undefined
  /** The chosen style or a near one; the exact style is preferred in the score. */
  fitsStyle: (g: OutfitGarment) => boolean
  candidatesOf: (slot: Slot) => OutfitGarment[]
  /** Cold weather: a summer top is offered only when there is a layer to cover it. */
  canLayer: boolean
  needsLayer: (g: OutfitGarment) => boolean
}

function select(wardrobe: OutfitGarment[], occasion: Occasion, opts: GenerateOptions): Selection {
  const avoid = new Set(opts.avoid ?? [])
  const pinned = new Set((opts.pinned ?? []).filter(id => !avoid.has(id)))
  const held = new Set([...pinned, ...(opts.keep ?? [])].filter(id => !avoid.has(id)))
  const swap = opts.swapSlot
  const fitsStyle = (g: OutfitGarment) => !avoid.has(g.id) && g.styles.some(s => nearStyle(occasion.style, s))
  const candidatesOf = (slot: Slot) => wardrobe.filter(g => g.slot === slot && fitsStyle(g) && g.seasons.includes(occasion.season))
  const pinOf = (slot: Slot) => wardrobe.find(g => g.slot === slot && held.has(g.id))
  const cold = occasion.season === 'freddo'
  return {
    occasion, swap, pinned, held, wardrobe, pinOf, fitsStyle, candidatesOf,
    heatOuterwear: new Set(opts.blazerTypeIds ?? []),
    canLayer: cold && (!!pinOf('sopra_strato') || (!swap && candidatesOf('sopra_strato').length > 0)),
    needsLayer: g => cold && g.slot === 'sopra_base' && !g.seasons.includes('freddo') && !held.has(g.id)
  }
}

/** The body: a top with a bottom, or a dress/jumpsuit on its own. */
function bodyChoice(sel: Selection, missing: Slot[]): Choice {
  const dressPin = sel.pinOf('intero')
  if (dressPin) return [[dressPin]]
  const topPin = sel.pinOf('sopra_base')
  const bottomPin = sel.pinOf('sotto')
  const tops = topPin ? [topPin] : sel.canLayer ? sel.wardrobe.filter(g => g.slot === 'sopra_base' && sel.fitsStyle(g)) : sel.candidatesOf('sopra_base')
  const bottoms = bottomPin ? [bottomPin] : sel.candidatesOf('sotto')
  const dresses = topPin || bottomPin ? [] : sel.candidatesOf('intero')
  // Swapping a dress offers only dresses; swapping a top or bottom keeps the other half.
  const pairs = sel.swap === 'intero' ? [] : tops.flatMap(t => bottoms.map(b => [t, b]))
  const body = [...pairs, ...dresses.map(d => [d])]
  if (!body.length && sel.swap === 'intero') missing.push('intero')
  else if (!body.length) {
    if (!tops.length) missing.push('sopra_base')
    if (!bottoms.length) missing.push('sotto')
  }
  return body
}

/** The options for one slot outside the body, or null when the slot stays out of the outfit. */
function slotChoice(sel: Selection, slot: Slot, rule: Rule, missing: Slot[]): Choice | null {
  const pin = sel.pinOf(slot)
  if (pin) return [[pin]]
  if (sel.swap && slot !== sel.swap) return null // changing one garment never adds another
  const effective = sel.swap === slot ? 'required' : rule
  if (effective === 'never' || effective === 'pinned-only') return null
  let candidates = sel.candidatesOf(slot)
  // In the heat, outerwear only makes sense as a blazer for an elegant occasion.
  if (slot === 'capospalla' && sel.occasion.season === 'caldo') candidates = candidates.filter(g => sel.heatOuterwear.has(g.typeId))
  if (effective === 'required') {
    if (!candidates.length) missing.push(slot)
    return candidates.map(c => [c])
  }
  return candidates.length ? [[], ...candidates.map(c => [c])] : null
}

/** Swapping an accessory: another one in its place. */
function accessorySwapChoice(sel: Selection, missing: Slot[]): Choice {
  const others = sel.candidatesOf('accessori').filter(g => !sel.held.has(g.id))
  if (!others.length) missing.push('accessori')
  return others.map(g => [g])
}

const OUTSIDE_BODY = SLOTS.filter(s => !['accessori', 'sopra_base', 'sotto', 'intero'].includes(s))

function choicesFor(sel: Selection): { choices: Choice[], missing: Slot[] } {
  const missing: Slot[] = []
  const rules = slotRules(sel.occasion)
  const choices = [bodyChoice(sel, missing)]
  for (const slot of OUTSIDE_BODY) {
    const choice = slotChoice(sel, slot, rules[slot], missing)
    if (choice) choices.push(choice)
  }
  if (sel.swap === 'accessori') choices.push(accessorySwapChoice(sel, missing))
  missing.sort((a, b) => SLOTS.indexOf(a) - SLOTS.indexOf(b))
  return { choices, missing }
}

/** Every valid combination of the choices (or a sample of them on a large wardrobe), scored. */
function scoreCombinations(sel: Selection, choices: Choice[], opts: GenerateOptions): Proposal[] {
  // Accessories are 0–n: every pinned one is a fixed extra, never a choice.
  const fixed = sel.wardrobe.filter(g => g.slot === 'accessori' && sel.held.has(g.id))
  const total = choices.reduce((p, c) => p * c.length, 1)
  const exclude = new Set(opts.exclude ?? [])
  const seen = new Set<string>()
  const proposals: Proposal[] = []
  // Index → one option per choice, like digits of a mixed-radix number.
  const combination = (index: number) => {
    const gs: OutfitGarment[] = [...fixed]
    for (const c of choices) {
      gs.push(...c[index % c.length]!)
      index = Math.floor(index / c.length)
    }
    return gs
  }
  // Every two garments must have styles that meet (Sport never with Elegante); pinned ones are the owner's call.
  const meet = (gs: OutfitGarment[]) => gs.every((a, i) => gs.slice(i + 1).every(b => sel.pinned.has(a.id) || sel.pinned.has(b.id) || stylesMeet(a.styles, b.styles)))
  const consider = (index: number) => {
    const gs = combination(index)
    const key = proposalKey(gs.map(g => g.id))
    if (seen.has(key) || exclude.has(key) || !meet(gs)) return
    if (gs.some(sel.needsLayer) && !gs.some(g => g.slot === 'sopra_strato')) return
    seen.add(key)
    const share = gs.filter(g => g.styles.includes(sel.occasion.style)).length / gs.length
    proposals.push({ garmentIds: gs.map(g => g.id), score: scoreOutfit(gs, { season: sel.occasion.season, pinned: sel.pinned }) + EXACT_STYLE_BONUS * share })
  }
  if (total <= MAX_COMBINATIONS) {
    for (let i = 0; i < total; i++) consider(i)
  } else {
    // shortcut: random sampling above 20k combinations, upgrade to beam search if proposals feel random on a large wardrobe
    const rand = mulberry32(opts.seed ?? 1)
    for (let i = 0; i < MAX_COMBINATIONS; i++) consider(Math.floor(rand() * total))
  }
  return proposals.sort((a, b) => b.score - a.score || proposalKey(a.garmentIds).localeCompare(proposalKey(b.garmentIds)))
}

/** Steps: who is fixed and who fits → the options per slot → valid combinations, scored → a varied few. */
export function generateOutfits(wardrobe: OutfitGarment[], occasion: Occasion, opts: GenerateOptions): { proposals: Proposal[], missing: Slot[] } {
  const sel = select(wardrobe, occasion, opts)
  const { choices, missing } = choicesFor(sel)
  if (missing.length) return { proposals: [], missing }
  return { proposals: pickVaried(scoreCombinations(sel, choices, opts), opts.count ?? 5), missing: [] }
}

const REUSE_PENALTY = 0.75 // per garment already shown in an earlier proposal
const VARIETY_POOL = 500

// Greedy: the best proposal first, then each next one trades a little score for garments not shown yet.
function pickVaried(sorted: Proposal[], count: number): Proposal[] {
  const pool = sorted.slice(0, VARIETY_POOL)
  const used = new Set<string>()
  const picked: Proposal[] = []
  while (picked.length < count && pool.length) {
    let best = 0, bestValue = -Infinity
    pool.forEach((p, i) => {
      const value = p.score - REUSE_PENALTY * p.garmentIds.filter(id => used.has(id)).length
      if (value > bestValue) { best = i; bestValue = value }
    })
    const [p] = pool.splice(best, 1)
    p!.garmentIds.forEach(id => used.add(id))
    picked.push(p!)
  }
  return picked.sort((a, b) => b.score - a.score)
}
