import { SLOTS, type Formality, type GarmentColor, type Season, type Slot } from '../domain'
import { scoreOutfit } from './score'

export type OutfitGarment = { id: string, slot: Slot, colors: GarmentColor[], formality: Formality[], seasons: Season[], typeId: string }
export type Occasion = { formality: Formality, season: Season }
export type GenerateOptions = { pinned?: string[], exclude?: string[], count?: number, seed?: number, blazerTypeIds?: string[] }
export type Proposal = { garmentIds: string[], score: number }

const MAX_COMBINATIONS = 20_000

type Rule = 'required' | 'optional' | 'never' | 'pinned-only'
function slotRules({ formality, season }: Occasion): Record<Slot, Rule> {
  return {
    testa: 'pinned-only',
    accessori: 'pinned-only',
    sopra_base: 'required',
    sotto: 'required',
    piedi: 'required',
    sopra_strato: season === 'caldo' ? 'never' : 'optional',
    capospalla: season === 'freddo' ? 'required' : season === 'mezza' || formality === 'elegante' ? 'optional' : 'never'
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
  const fits = (g: OutfitGarment) => g.formality.includes(occasion.formality) && g.seasons.includes(occasion.season)
  const blazers = new Set(opts.blazerTypeIds ?? [])

  // Accessories are 0–n: every pinned one is a fixed extra, never a choice.
  const fixed = wardrobe.filter(g => g.slot === 'accessori' && pinned.has(g.id))
  const choices: (OutfitGarment | null)[][] = []
  const missing: Slot[] = []
  for (const slot of SLOTS.filter(s => s !== 'accessori')) {
    const pin = wardrobe.find(g => g.slot === slot && pinned.has(g.id))
    if (pin) { choices.push([pin]); continue }
    const rule = rules[slot]
    if (rule === 'never' || rule === 'pinned-only') continue
    let candidates = wardrobe.filter(g => g.slot === slot && fits(g))
    // In the heat, outerwear only makes sense as a blazer for an elegant occasion.
    if (slot === 'capospalla' && occasion.season === 'caldo') candidates = candidates.filter(g => blazers.has(g.typeId))
    if (rule === 'required') {
      if (!candidates.length) missing.push(slot)
      choices.push(candidates)
    } else if (candidates.length) {
      choices.push([null, ...candidates])
    }
  }
  if (missing.length) return { proposals: [], missing }

  const total = choices.reduce((p, c) => p * c.length, 1)
  const exclude = new Set(opts.exclude ?? [])
  const seen = new Set<string>()
  const proposals: Proposal[] = []
  const pick = (index: number) => {
    const ids: OutfitGarment[] = [...fixed]
    for (const c of choices) {
      const g = c[index % c.length]
      index = Math.floor(index / c.length)
      if (g) ids.push(g)
    }
    return ids
  }
  const consider = (index: number) => {
    const gs = pick(index)
    const key = proposalKey(gs.map(g => g.id))
    if (seen.has(key) || exclude.has(key)) return
    seen.add(key)
    proposals.push({ garmentIds: gs.map(g => g.id), score: scoreOutfit(gs) })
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
