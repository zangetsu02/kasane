import { differenceCiede2000 } from 'culori'
import { CATALOGUE, HEAT_OUTERWEAR_TYPE_IDS, type OutfitRuleId, SEASONS, showsGender, STYLES, type GenderSetting, type Season, type Slot, type Style } from '../domain'
import { isNeutral } from '../color'
import { allOutfits, type Occasion, type OutfitGarment } from './generate'
import { matchPalette, missingColours } from './palettes'

/** A garment worth buying: a category in a colour, and what it would make possible. */
/** palettes: the combinations it would complete with the owner's garments (yours first, then Sanzo Wada's). */
export type Purchase = { typeId: string, slot: Slot, hex: string, styles: Style[], seasons: Season[], unlocks: number, example: string[], palettes: string[] }
/** A style and season with no outfit at all, and the purchases that would complete it. */
export type Gap = { style: Style, season: Season, missing: Slot[], items: Purchase[], unlocks: number }

// Categories worth suggesting, with the styles a new one can be bought for and the seasons it is worn in.
// Wider than the category defaults: a shirt or trousers can be bought for an elegant look. Hats and accessories never complete an outfit.
const ALL: Season[] = ['hot', 'mild', 'cold']
const SUGGESTABLE: { typeId: string, styles: Style[], seasons: Season[] }[] = [
  { typeId: 't-shirts-tops', styles: ['streetwear', 'casual', 'sport', 'minimal'], seasons: ['hot', 'mild'] },
  { typeId: 'shirts', styles: ['casual', 'minimal', 'elegant'], seasons: ALL },
  { typeId: 'polos', styles: ['casual', 'minimal'], seasons: ['hot', 'mild'] },
  { typeId: 'sweatshirts', styles: ['streetwear', 'casual', 'sport'], seasons: ['mild', 'cold'] },
  { typeId: 'sweaters-cardigans', styles: ['casual', 'minimal', 'elegant'], seasons: ['mild', 'cold'] },
  { typeId: 'blazers', styles: ['minimal', 'elegant'], seasons: ALL },
  { typeId: 'jackets', styles: ['streetwear', 'casual', 'sport'], seasons: ['mild', 'cold'] },
  { typeId: 'coats', styles: ['casual', 'minimal', 'elegant'], seasons: ['cold'] },
  { typeId: 'trousers', styles: ['casual', 'minimal', 'elegant'], seasons: ALL },
  { typeId: 'jeans', styles: ['streetwear', 'casual'], seasons: ALL },
  { typeId: 'shorts', styles: ['streetwear', 'casual', 'sport'], seasons: ['hot'] },
  { typeId: 'sportswear', styles: ['sport', 'streetwear'], seasons: ALL },
  { typeId: 'skirts', styles: ['casual', 'minimal', 'elegant'], seasons: ['hot', 'mild'] },
  { typeId: 'dresses', styles: ['casual', 'minimal', 'elegant'], seasons: ['hot', 'mild'] },
  { typeId: 'sneakers', styles: ['streetwear', 'casual', 'sport', 'minimal'], seasons: ALL },
  { typeId: 'boots', styles: ['streetwear', 'casual'], seasons: ['mild', 'cold'] },
  { typeId: 'dress-shoes', styles: ['minimal', 'elegant'], seasons: ALL },
  { typeId: 'loafers', styles: ['casual', 'minimal', 'elegant'], seasons: ['hot', 'mild'] },
  { typeId: 'heels', styles: ['minimal', 'elegant'], seasons: ALL },
  { typeId: 'sandals-slides', styles: ['casual'], seasons: ['hot'] }
]

// Neutrals first (they win ties), then the accents of the owner's combinations and a few classics.
export const SUGGESTED_COLOURS = [
  '#111111', '#f5f5f5', '#808080', '#1f2a44', '#d2b48c', '#6b4f3a',
  '#556b2f', '#832026', '#d7242e', '#efacc9', '#3a75c4', '#e5dd34', '#3c6333'
]

const GOOD_SCORE = 3 // "neutrals and at most one accent": the baseline of a good outfit
const MAX_MORE = 5
const VIRTUAL = 'virtual'

const slotOf = (typeId: string) => CATALOGUE.find(c => c.id === typeId)!.slot
type Candidate = typeof SUGGESTABLE[number]
const virtual = (c: Candidate, hex: string, styles: Style[], i = 0): OutfitGarment =>
  ({ id: `${VIRTUAL}-${i}`, slot: slotOf(c.typeId), typeId: c.typeId, colors: [{ hex, weight: 1 }], styles, seasons: c.seasons })
const toPurchase = (v: OutfitGarment, unlocks: number, example: string[], palettes: string[] = []): Purchase =>
  ({ typeId: v.typeId, slot: v.slot, hex: v.colors[0]!.hex, styles: v.styles, seasons: v.seasons, unlocks, example, palettes })

/** Good outfits with the added garments in them, for one occasion. */
function goodWith(wardrobe: OutfitGarment[], added: OutfitGarment[], occasion: Occasion, rulesOff: OutfitRuleId[]) {
  const r = allOutfits([...wardrobe, ...added], occasion, { keep: added.map(v => v.id), blazerTypeIds: HEAT_OUTERWEAR_TYPE_IDS, rulesOff })
  return r.proposals.filter(p => p.score >= GOOD_SCORE)
}
const ownGarments = (ids: string[]) => ids.filter(id => !id.startsWith(VIRTUAL))
const deltaE = differenceCiede2000()
const SAME_COLOUR_DELTA_E = 10
// Another white sneaker when there is one already is not a purchase that adds anything.
const owned = (wardrobe: OutfitGarment[], typeId: string, hex: string) =>
  wardrobe.some(g => g.typeId === typeId && g.colors[0] && deltaE(g.colors[0].hex, hex) < SAME_COLOUR_DELTA_E)

export function suggestPurchases(wardrobe: OutfitGarment[], opts: { gender: GenderSetting, season?: Season, rulesOff?: OutfitRuleId[] }): { gaps: Gap[], more: Purchase[] } {
  if (!wardrobe.length) return { gaps: [], more: [] }
  const visible = SUGGESTABLE.filter(s => showsGender(opts.gender, CATALOGUE.find(c => c.id === s.typeId)!.gender))
  const rulesOff = opts.rulesOff ?? []
  return { gaps: gapsOf(wardrobe, visible, rulesOff, opts.season), more: moreOf(wardrobe, visible, rulesOff) }
}

function gapsOf(wardrobe: OutfitGarment[], visible: typeof SUGGESTABLE, rulesOff: OutfitRuleId[], current?: Season): Gap[] {
  const gaps: Gap[] = []
  for (const style of STYLES) for (const season of SEASONS) {
    const occasion = { style, season }
    const { missing } = allOutfits(wardrobe, occasion, {})
    if (!missing.length) continue
    // The category for each missing place: one of this style, worn in this season.
    const picks = missing.map(slot => visible.find(s => slotOf(s.typeId) === slot && s.styles.includes(style) && s.seasons.includes(season)))
    if (picks.some(p => !p)) continue // nothing in the catalogue can fill it: not a purchase to suggest
    // Bought for this style. Colour by colour, keep the one that goes with the most outfits (neutrals win ties);
    // the other places wait in black.
    const chosen = picks.map((p, i) => virtual(p!, SUGGESTED_COLOURS[0]!, [style], i))
    for (const [i, p] of picks.entries()) {
      let best = { hex: SUGGESTED_COLOURS[0]!, count: -1 }
      for (const hex of SUGGESTED_COLOURS) {
        if (owned(wardrobe, p!.typeId, hex)) continue
        const trial = chosen.map((v, j) => j === i ? virtual(p!, hex, [style], i) : v)
        const count = goodWith(wardrobe, trial, occasion, rulesOff).length
        if (count > best.count) best = { hex, count }
      }
      chosen[i] = virtual(p!, best.hex, [style], i)
    }
    const outfits = goodWith(wardrobe, chosen, occasion, rulesOff)
    const example = ownGarments(outfits[0]?.garmentIds ?? [])
    gaps.push({ style, season, missing, items: chosen.map(v => toPurchase(v, outfits.length, example)), unlocks: outfits.length })
  }
  return gaps.sort((a, b) => Number(b.season === current) - Number(a.season === current) || a.items.length - b.items.length || b.unlocks - a.unlocks)
}

const DISTINCT_DELTA_E = 15 // burgundy and bright red are two purchases; two near reds are one
const MAX_PALETTE_COLOURS = 16 // the colours completing the most combinations; each one is tried on every category

/**
 * Single purchases that add colour: a colour missing from a combination (the owner's or Wada's) whose other
 * colours are already in the wardrobe, in the category where it completes the most combinations.
 * At most one neutral basic, never two colours that read alike, one per category.
 */
function moreOf(wardrobe: OutfitGarment[], visible: typeof SUGGESTABLE, rulesOff: OutfitRuleId[]): Purchase[] {
  const missing = [...missingColours(wardrobe)]
    .sort(([, a], [, b]) => Number(b.some(p => p.own)) - Number(a.some(p => p.own)) || b.length - a.length)
    .slice(0, MAX_PALETTE_COLOURS)
  const colours = [...missing.map(([hex]) => hex), ...SUGGESTED_COLOURS.filter(isNeutral)]
  const tried: Purchase[] = []
  for (const s of visible) for (const hex of colours) {
    if (owned(wardrobe, s.typeId, hex)) continue
    const v = virtual(s, hex, s.styles)
    const byId = new Map([...wardrobe, v].map(g => [g.id, g]))
    const palettes = new Map<string, boolean>() // name → own
    let unlocks = 0, example: string[] = [], exampleScore = -Infinity
    for (const style of v.styles) for (const season of v.seasons) {
      for (const o of goodWith(wardrobe, [v], { style, season }, rulesOff)) {
        const p = matchPalette(o.garmentIds.map(id => byId.get(id)!))
        if (p) palettes.set(p.name, p.own)
        // A colour counts the outfits where it makes a combination; a neutral basic every good outfit.
        if (!p && !isNeutral(hex)) continue
        unlocks++
        const score = o.score + (p ? 10 : 0)
        if (score > exampleScore) { example = ownGarments(o.garmentIds); exampleScore = score }
      }
    }
    const names = [...palettes].sort(([, a], [, b]) => Number(b) - Number(a)).map(([name]) => name)
    if (unlocks > 0) tried.push(toPurchase(v, unlocks, example, names))
  }
  // Combinations completed first (the owner's count double), then outfits.
  const value = (p: Purchase) => p.palettes.length + p.palettes.filter(n => !n.startsWith('Wada')).length
  tried.sort((a, b) => value(b) - value(a) || b.unlocks - a.unlocks)
  const picked: Purchase[] = []
  for (const p of tried) {
    if (picked.length === MAX_MORE) break
    if (picked.some(x => x.typeId === p.typeId || deltaE(x.hex, p.hex) < DISTINCT_DELTA_E)) continue
    if (isNeutral(p.hex) && picked.some(x => isNeutral(x.hex))) continue
    picked.push(p)
  }
  return picked
}
