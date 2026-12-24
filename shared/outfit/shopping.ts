import { differenceCiede2000 } from 'culori'
import { CATALOGUE, HEAT_OUTERWEAR_TYPE_IDS, SEASONS, showsGender, STYLES, type GenderSetting, type Season, type Slot, type Style } from '../domain'
import { allOutfits, type Occasion, type OutfitGarment } from './generate'

/** A garment worth buying: a category in a colour, and what it would make possible. */
export type Purchase = { typeId: string, slot: Slot, hex: string, styles: Style[], seasons: Season[], unlocks: number, example: string[] }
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
const toPurchase = (v: OutfitGarment, unlocks: number, example: string[]): Purchase =>
  ({ typeId: v.typeId, slot: v.slot, hex: v.colors[0]!.hex, styles: v.styles, seasons: v.seasons, unlocks, example })

/** Good outfits with the added garments in them, for one occasion. */
function goodWith(wardrobe: OutfitGarment[], added: OutfitGarment[], occasion: Occasion) {
  const r = allOutfits([...wardrobe, ...added], occasion, { keep: added.map(v => v.id), blazerTypeIds: HEAT_OUTERWEAR_TYPE_IDS })
  return r.proposals.filter(p => p.score >= GOOD_SCORE)
}
const ownGarments = (ids: string[]) => ids.filter(id => !id.startsWith(VIRTUAL))
const deltaE = differenceCiede2000()
const SAME_COLOUR_DELTA_E = 10
// Another white sneaker when there is one already is not a purchase that adds anything.
const owned = (wardrobe: OutfitGarment[], typeId: string, hex: string) =>
  wardrobe.some(g => g.typeId === typeId && g.colors[0] && deltaE(g.colors[0].hex, hex) < SAME_COLOUR_DELTA_E)

export function suggestPurchases(wardrobe: OutfitGarment[], opts: { gender: GenderSetting, season?: Season }): { gaps: Gap[], more: Purchase[] } {
  if (!wardrobe.length) return { gaps: [], more: [] }
  const visible = SUGGESTABLE.filter(s => showsGender(opts.gender, CATALOGUE.find(c => c.id === s.typeId)!.gender))
  return { gaps: gapsOf(wardrobe, visible, opts.season), more: moreOf(wardrobe, visible) }
}

function gapsOf(wardrobe: OutfitGarment[], visible: typeof SUGGESTABLE, current?: Season): Gap[] {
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
        const count = goodWith(wardrobe, trial, occasion).length
        if (count > best.count) best = { hex, count }
      }
      chosen[i] = virtual(p!, best.hex, [style], i)
    }
    const outfits = goodWith(wardrobe, chosen, occasion)
    const example = ownGarments(outfits[0]?.garmentIds ?? [])
    gaps.push({ style, season, missing, items: chosen.map(v => toPurchase(v, outfits.length, example)), unlocks: outfits.length })
  }
  return gaps.sort((a, b) => Number(b.season === current) - Number(a.season === current) || a.items.length - b.items.length || b.unlocks - a.unlocks)
}

function moreOf(wardrobe: OutfitGarment[], visible: typeof SUGGESTABLE): Purchase[] {
  const best: Purchase[] = []
  for (const s of visible) {
    let top: Purchase | null = null
    for (const hex of SUGGESTED_COLOURS) {
      if (owned(wardrobe, s.typeId, hex)) continue
      const v = virtual(s, hex, s.styles)
      let unlocks = 0, example: string[] = []
      for (const style of v.styles) for (const season of v.seasons) {
        const outfits = goodWith(wardrobe, [v], { style, season })
        if (!example.length && outfits[0]) example = ownGarments(outfits[0].garmentIds)
        unlocks += outfits.length
      }
      if (!top || unlocks > top.unlocks) top = toPurchase(v, unlocks, example)
    }
    if (top && top.unlocks > 0) best.push(top)
  }
  return best.sort((a, b) => b.unlocks - a.unlocks).slice(0, MAX_MORE)
}
