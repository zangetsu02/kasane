import { SLOTS, nearStyle, stylesMeet, type Fit, type Pattern, type Style, type GarmentColor, type Season, type Slot } from '../domain'
import { mulberry32 } from '../random'
import { matchPalette } from './palettes'
import { scoreOutfit, type Taste } from './score'
import { visibleWeight } from './visibility'

export type OutfitGarment = { id: string, slot: Slot, colors: GarmentColor[], styles: Style[], seasons: Season[], typeId: string, pattern?: Pattern | null, fit?: Fit | null }
export type Occasion = { style: Style, season: Season }
// "Cambia solo questo": keep = the rest of the outfit (fixed, but still style-checked, unlike the owner's pins),
// avoid = the garment being replaced (wins over a pin), swapSlot = the only place a new garment may go.
export type GenerateOptions = { pinned?: string[], keep?: string[], avoid?: string[], swapSlot?: Slot, exclude?: string[], count?: number, seed?: number, blazerTypeIds?: string[], taste?: Taste }
export type Proposal = { garmentIds: string[], score: number }

const MAX_COMBINATIONS = 20_000
const EXACT_STYLE_BONUS = 2.25 // an outfit all in the chosen style, scaled by the share of garments in it
// The owner's liked looks end in leather shoes or boots, not sneakers, even with jeans and hoodies: a tie-breaker, not a rule.
const LEATHER_SHOES = new Set(['boots', 'loafers', 'dress-shoes'])
const LEATHER_SHOE_BONUS = 0.25

type Rule = 'required' | 'optional' | 'never' | 'pinned-only'
function slotRules({ style, season }: Occasion): Record<Slot, Rule> {
  return {
    head: 'pinned-only',
    accessories: 'pinned-only',
    dress: 'pinned-only', // handled with top and bottom as the body, see bodyChoice
    top: 'required',
    bottom: 'required',
    feet: 'required',
    layer: season === 'hot' ? 'never' : 'optional',
    outerwear: season === 'cold' ? 'required' : season === 'mild' || style === 'elegant' || style === 'minimal' ? 'optional' : 'never'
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
  taste: Taste
  wardrobe: OutfitGarment[]
  pinOf: (slot: Slot) => OutfitGarment | undefined
  /** The chosen style or a near one; the exact style is preferred in the score. */
  fitsStyle: (g: OutfitGarment) => boolean
  candidatesOf: (slot: Slot) => OutfitGarment[]
  /** Cold weather: a summer top is offered only when there is a layer to cover it. */
  canLayer: boolean
  /** Out of the heat a sweater or sweatshirt may go without a top underneath. */
  topOptional: boolean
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
  const cold = occasion.season === 'cold'
  return {
    occasion, swap, pinned, held, wardrobe, pinOf, fitsStyle, candidatesOf,
    heatOuterwear: new Set(opts.blazerTypeIds ?? []),
    taste: opts.taste ?? {},
    canLayer: cold && (!!pinOf('layer') || (!swap && candidatesOf('layer').length > 0)),
    topOptional: occasion.season !== 'hot' && swap !== 'top' && (!!pinOf('layer') || ((!swap || swap === 'layer') && candidatesOf('layer').length > 0)),
    needsLayer: g => cold && g.slot === 'top' && !g.seasons.includes('cold') && !held.has(g.id)
  }
}

/** The body: a top with a bottom, or a dress/jumpsuit on its own. */
function bodyChoice(sel: Selection, missing: Slot[]): Choice {
  const dressPin = sel.pinOf('dress')
  if (dressPin) return [[dressPin]]
  const topPin = sel.pinOf('top')
  const bottomPin = sel.pinOf('bottom')
  // Swapping anything else in a look without a top never adds one.
  const keepsTopless = !!sel.swap && sel.swap !== 'top' && !topPin && !!bottomPin
  const tops = topPin ? [topPin] : keepsTopless ? [] : sel.canLayer ? sel.wardrobe.filter(g => g.slot === 'top' && sel.fitsStyle(g)) : sel.candidatesOf('top')
  const bottoms = bottomPin ? [bottomPin] : sel.candidatesOf('bottom')
  const dresses = topPin || bottomPin ? [] : sel.candidatesOf('dress')
  // Swapping a dress offers only dresses; swapping a top or bottom keeps the other half.
  const pairs = sel.swap === 'dress' ? [] : tops.flatMap(t => bottoms.map(b => [t, b]))
  if (sel.topOptional && !topPin && sel.swap !== 'dress') pairs.push(...bottoms.map(b => [b]))
  const body = [...pairs, ...dresses.map(d => [d])]
  if (!body.length && sel.swap === 'dress') missing.push('dress')
  else if (!body.length) {
    if (!tops.length) missing.push('top')
    if (!bottoms.length) missing.push('bottom')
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
  if (slot === 'outerwear' && sel.occasion.season === 'hot') candidates = candidates.filter(g => sel.heatOuterwear.has(g.typeId))
  if (effective === 'required') {
    if (!candidates.length) missing.push(slot)
    return candidates.map(c => [c])
  }
  return candidates.length ? [[], ...candidates.map(c => [c])] : null
}

/** Swapping an accessory: another one in its place. */
function accessorySwapChoice(sel: Selection, missing: Slot[]): Choice {
  const others = sel.candidatesOf('accessories').filter(g => !sel.held.has(g.id))
  if (!others.length) missing.push('accessories')
  return others.map(g => [g])
}

const OUTSIDE_BODY = SLOTS.filter(s => !['accessories', 'top', 'bottom', 'dress'].includes(s))

function choicesFor(sel: Selection): { choices: Choice[], missing: Slot[] } {
  const missing: Slot[] = []
  const rules = slotRules(sel.occasion)
  const choices = [bodyChoice(sel, missing)]
  for (const slot of OUTSIDE_BODY) {
    const choice = slotChoice(sel, slot, rules[slot], missing)
    if (choice) choices.push(choice)
  }
  if (sel.swap === 'accessories') choices.push(accessorySwapChoice(sel, missing))
  missing.sort((a, b) => SLOTS.indexOf(a) - SLOTS.indexOf(b))
  return { choices, missing }
}

/** Every valid combination of the choices (or a sample of them on a large wardrobe), scored. */
function scoreCombinations(sel: Selection, choices: Choice[], opts: GenerateOptions): Proposal[] {
  // Accessories are 0–n: every pinned one is a fixed extra, never a choice.
  const fixed = sel.wardrobe.filter(g => g.slot === 'accessories' && sel.held.has(g.id))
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
  const casualLook = sel.occasion.style === 'streetwear' || sel.occasion.style === 'casual'
  const consider = (index: number) => {
    const gs = combination(index)
    const key = proposalKey(gs.map(g => g.id))
    if (seen.has(key) || exclude.has(key) || !meet(gs)) return
    if (gs.some(sel.needsLayer) && !gs.some(g => g.slot === 'layer')) return
    if (!gs.some(g => g.slot === 'top' || g.slot === 'dress' || g.slot === 'layer')) return // a bare chest
    seen.add(key)
    const share = gs.filter(g => g.styles.includes(sel.occasion.style)).length / gs.length
    const leather = casualLook && !sel.taste.rulesOff?.includes('leatherShoes') && gs.some(g => g.slot === 'feet' && LEATHER_SHOES.has(g.typeId)) ? LEATHER_SHOE_BONUS : 0
    proposals.push({ garmentIds: gs.map(g => g.id), score: scoreOutfit(gs, { season: sel.occasion.season, pinned: sel.pinned, taste: sel.taste }) + EXACT_STYLE_BONUS * share + leather })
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
  const byId = new Map(sel.wardrobe.map(g => [g.id, g]))
  return { proposals: pickVaried(scoreCombinations(sel, choices, opts), opts.count ?? 5, ids => ids.map(id => byId.get(id)!), sel.held), missing: [] }
}

/** Every valid outfit, best first, unpicked: for counting what a garment would add ("Acquisti"). */
export function allOutfits(wardrobe: OutfitGarment[], occasion: Occasion, opts: GenerateOptions): { proposals: Proposal[], missing: Slot[] } {
  const sel = select(wardrobe, occasion, opts)
  const { choices, missing } = choicesFor(sel)
  return missing.length ? { proposals: [], missing } : { proposals: scoreCombinations(sel, choices, opts), missing: [] }
}

// Per earlier card a garment was already on, times how much of the look it makes there:
// the same jacket again is the same look, a tee under a sweater and a jacket barely shows.
const REUSE_PENALTY = 1.25
const VARIETY_POOL = 500
const SAME_PALETTE_MAX = 2 // a colour combination's bonus would otherwise fill every card with the same look
// The same visible garment on more cards than this reads as one outfit shown again (the owner's boots on 3 of 5).
const SAME_GARMENT_MAX = 2
const SHOWS = 0.3 // visible weight from which a repeat is noticed: shoes count, a tee under two layers does not

// Greedy: the best proposal first, then each next one trades a little score for garments not shown yet,
// and no colour combination or visible garment on more than two cards while others are left. Held garments
// (pins, the rest of a look being swapped) are on every card by design.
function pickVaried(sorted: Proposal[], count: number, garmentsOf: (ids: string[]) => OutfitGarment[], held: ReadonlySet<string> = new Set()): Proposal[] {
  const pool = sorted.slice(0, VARIETY_POOL).map((p) => {
    const gs = garmentsOf(p.garmentIds)
    return { p, palette: matchPalette(gs)?.name ?? null, weights: gs.map(g => [g.id, visibleWeight(g, gs)] as const) }
  })
  const used = new Map<string, number>()
  const palettes = new Map<string, number>()
  const picked: Proposal[] = []
  while (picked.length < count && pool.length) {
    let best = 0, bestValue = -Infinity
    pool.forEach(({ p, palette, weights }, i) => {
      const full = palette !== null && (palettes.get(palette) ?? 0) >= SAME_PALETTE_MAX
      // Counted per garment, so when every card left repeats something, the one repeating least wins.
      const worn = weights.filter(([id, w]) => w >= SHOWS && !held.has(id) && (used.get(id) ?? 0) >= SAME_GARMENT_MAX).length
      const reuse = weights.reduce((s, [id, w]) => s + (used.get(id) ?? 0) * w, 0)
      const value = p.score - REUSE_PENALTY * reuse - (full ? 1000 : 0) - 1000 * worn
      if (value > bestValue) { best = i; bestValue = value }
    })
    const [{ p, palette }] = pool.splice(best, 1) as [typeof pool[number]]
    p.garmentIds.forEach(id => used.set(id, (used.get(id) ?? 0) + 1))
    if (palette) palettes.set(palette, (palettes.get(palette) ?? 0) + 1)
    picked.push(p)
  }
  return picked.sort((a, b) => b.score - a.score)
}
