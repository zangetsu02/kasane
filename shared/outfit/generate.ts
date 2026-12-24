import { SLOTS, nearStyle, stylesMeet, type Style, type GarmentColor, type Season, type Slot } from '../domain'
import { scoreOutfit } from './score'

export type OutfitGarment = { id: string, slot: Slot, colors: GarmentColor[], styles: Style[], seasons: Season[], typeId: string }
export type Occasion = { style: Style, season: Season }
// avoid: garment ids never offered ("Cambia solo questo").
export type GenerateOptions = { pinned?: string[], exclude?: string[], avoid?: string[], count?: number, seed?: number, blazerTypeIds?: string[] }
export type Proposal = { garmentIds: string[], score: number }

const MAX_COMBINATIONS = 20_000
const EXACT_STYLE_BONUS = 0.75 // per garment of the chosen style, over a near one

type Rule = 'required' | 'optional' | 'never' | 'pinned-only'
function slotRules({ style, season }: Occasion): Record<Slot, Rule> {
  return {
    testa: 'pinned-only',
    accessori: 'pinned-only',
    intero: 'pinned-only', // handled with top and bottom as the body, see generateOutfits
    sopra_base: 'required',
    sotto: 'required',
    piedi: 'required',
    sopra_strato: season === 'caldo' ? 'never' : 'optional',
    capospalla: season === 'freddo' ? 'required' : season === 'mezza' || style === 'elegante' || style === 'minimal' ? 'optional' : 'never'
  }
}

export const proposalKey = (ids: string[]) => [...ids].sort().join(',')

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generateOutfits(wardrobe: OutfitGarment[], occasion: Occasion, opts: GenerateOptions): { proposals: Proposal[], missing: Slot[] } {
  const pinned = new Set(opts.pinned ?? [])
  const rules = slotRules(occasion)
  const avoid = new Set(opts.avoid ?? [])
  // The chosen style or a near one; the exact style is preferred in the score.
  const fits = (g: OutfitGarment) => !avoid.has(g.id) && g.styles.some(s => nearStyle(occasion.style, s)) && g.seasons.includes(occasion.season)
  const blazers = new Set(opts.blazerTypeIds ?? [])

  // Accessories are 0–n: every pinned one is a fixed extra, never a choice.
  const fixed = wardrobe.filter(g => g.slot === 'accessori' && pinned.has(g.id))
  // Each choice is a list of options; an option is the garments it adds (empty = skip the slot).
  const choices: OutfitGarment[][][] = []
  const missing: Slot[] = []
  const pinOf = (slot: Slot) => wardrobe.find(g => g.slot === slot && pinned.has(g.id))
  const candidatesOf = (slot: Slot) => wardrobe.filter(g => g.slot === slot && fits(g))

  // The body: a top with a bottom, or a dress/jumpsuit on its own.
  const dressPin = pinOf('intero')
  if (dressPin) {
    choices.push([[dressPin]])
  } else {
    const topPin = pinOf('sopra_base')
    const bottomPin = pinOf('sotto')
    const tops = topPin ? [topPin] : candidatesOf('sopra_base')
    const bottoms = bottomPin ? [bottomPin] : candidatesOf('sotto')
    const dresses = topPin || bottomPin ? [] : candidatesOf('intero')
    const body = [...tops.flatMap(t => bottoms.map(b => [t, b])), ...dresses.map(d => [d])]
    if (!body.length) {
      if (!tops.length) missing.push('sopra_base')
      if (!bottoms.length) missing.push('sotto')
    }
    choices.push(body)
  }

  for (const slot of SLOTS.filter(s => !['accessori', 'sopra_base', 'sotto', 'intero'].includes(s))) {
    const pin = pinOf(slot)
    if (pin) { choices.push([[pin]]); continue }
    const rule = rules[slot]
    if (rule === 'never' || rule === 'pinned-only') continue
    let candidates = candidatesOf(slot)
    // In the heat, outerwear only makes sense as a blazer for an elegant occasion.
    if (slot === 'capospalla' && occasion.season === 'caldo') candidates = candidates.filter(g => blazers.has(g.typeId))
    if (rule === 'required') {
      if (!candidates.length) missing.push(slot)
      choices.push(candidates.map(c => [c]))
    } else if (candidates.length) {
      choices.push([[], ...candidates.map(c => [c])])
    }
  }
  missing.sort((a, b) => SLOTS.indexOf(a) - SLOTS.indexOf(b))
  if (missing.length) return { proposals: [], missing }

  const total = choices.reduce((p, c) => p * c.length, 1)
  const exclude = new Set(opts.exclude ?? [])
  const seen = new Set<string>()
  const proposals: Proposal[] = []
  const pick = (index: number) => {
    const ids: OutfitGarment[] = [...fixed]
    for (const c of choices) {
      ids.push(...c[index % c.length]!)
      index = Math.floor(index / c.length)
    }
    return ids
  }
  // Every two garments must have styles that meet (Sport never with Elegante); pinned ones are the owner's call.
  const meet = (gs: OutfitGarment[]) => gs.every((a, i) => gs.slice(i + 1).every(b => pinned.has(a.id) || pinned.has(b.id) || stylesMeet(a.styles, b.styles)))
  const consider = (index: number) => {
    const gs = pick(index)
    const key = proposalKey(gs.map(g => g.id))
    if (seen.has(key) || exclude.has(key) || !meet(gs)) return
    seen.add(key)
    const exact = gs.filter(g => g.styles.includes(occasion.style)).length
    proposals.push({ garmentIds: gs.map(g => g.id), score: scoreOutfit(gs, { season: occasion.season, pinned }) + EXACT_STYLE_BONUS * exact })
  }
  if (total <= MAX_COMBINATIONS) {
    for (let i = 0; i < total; i++) consider(i)
  } else {
    // shortcut: random sampling above 20k combinations, upgrade to beam search if proposals feel random on a large wardrobe
    const rand = mulberry32(opts.seed ?? 1)
    for (let i = 0; i < MAX_COMBINATIONS; i++) consider(Math.floor(rand() * total))
  }

  proposals.sort((a, b) => b.score - a.score || proposalKey(a.garmentIds).localeCompare(proposalKey(b.garmentIds)))
  return { proposals: pickVaried(proposals, opts.count ?? 5), missing: [] }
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
