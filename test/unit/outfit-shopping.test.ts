import { describe, expect, it } from 'vitest'
import { CATALOGUE, SEASONS, type Season, type Slot, type Style } from '../../shared/domain'
import type { OutfitGarment } from '../../shared/outfit/generate'
import { SUGGESTED_COLOURS, suggestPurchases } from '../../shared/outfit/shopping'
import { differenceCiede2000 } from 'culori'
import { isNeutral } from '../../shared/color'

let n = 0
const g = (slot: Slot, hex: string, typeId: string, styles: Style[] = ['casual'], seasons: Season[] = [...SEASONS]): OutfitGarment =>
  ({ id: `w${n++}`, slot, typeId, colors: [{ hex, weight: 1 }], styles, seasons })
const casualWardrobe = () => [
  g('top', '#f5f5f5', 't-shirts-tops'), g('top', '#111111', 't-shirts-tops'),
  g('bottom', '#1f2a44', 'jeans'), g('bottom', '#808080', 'trousers'),
  g('feet', '#f5f5f5', 'sneakers'), g('outerwear', '#111111', 'jackets', ['casual'], ['mild', 'cold'])
]
const slotOf = (typeId: string) => CATALOGUE.find(c => c.id === typeId)!.slot

describe('suggestPurchases', () => {
  it('suggests nothing for an empty wardrobe', () => {
    expect(suggestPurchases([], { gender: 'both' })).toEqual({ gaps: [], more: [] })
  })

  it('fills the gaps: one garment per missing place, in a category of that style', () => {
    const { gaps } = suggestPurchases(casualWardrobe(), { gender: 'men' })
    const elegant = gaps.find(x => x.style === 'elegant' && x.season === 'mild')!
    expect(elegant).toBeDefined()
    expect(elegant.items.map(i => i.slot).sort()).toEqual([...elegant.missing].sort())
    for (const i of elegant.items) {
      expect(slotOf(i.typeId)).toBe(i.slot)
      expect(i.styles).toContain('elegant')
      expect(SUGGESTED_COLOURS).toContain(i.hex)
    }
    expect(elegant.unlocks).toBeGreaterThan(0)
  })

  it('puts the current season first, then the gaps needing fewer purchases', () => {
    const { gaps } = suggestPurchases(casualWardrobe(), { gender: 'men', season: 'cold' })
    const firstOther = gaps.findIndex(x => x.season !== 'cold')
    expect(gaps.slice(0, firstOther === -1 ? undefined : firstOther).every(x => x.season === 'cold')).toBe(true)
    const cold = gaps.filter(x => x.season === 'cold').map(x => x.items.length)
    expect(cold).toEqual([...cold].sort((a, b) => a - b))
  })

  it('ranks single purchases by the combinations they complete, at most five, one per category', () => {
    const { more } = suggestPurchases(casualWardrobe(), { gender: 'men' })
    expect(more.length).toBeGreaterThan(0)
    expect(more.length).toBeLessThanOrEqual(5)
    expect(new Set(more.map(m => m.typeId)).size).toBe(more.length)
    expect(more.map(m => m.palettes.length > 0)).toEqual([...more.map(m => m.palettes.length > 0)].sort((a, b) => Number(b) - Number(a)))
    expect(more.every(m => m.unlocks > 0)).toBe(true)
  })

  it('shows an example outfit made of the owner\'s garments', () => {
    const wardrobe = casualWardrobe()
    const ids = new Set(wardrobe.map(x => x.id))
    const { more } = suggestPurchases(wardrobe, { gender: 'men' })
    expect(more[0]!.example.length).toBeGreaterThan(0)
    expect(more[0]!.example.every(id => ids.has(id))).toBe(true)
  })

  it('never suggests categories the gender setting hides, nor hats and accessories', () => {
    const all = suggestPurchases(casualWardrobe(), { gender: 'men' })
    const items = [...all.more, ...all.gaps.flatMap(x => x.items)]
    const hidden = new Set(CATALOGUE.filter(c => c.gender === 'women').map(c => c.id))
    expect(items.some(i => hidden.has(i.typeId))).toBe(false)
    expect(items.some(i => i.slot === 'head' || i.slot === 'accessories')).toBe(false)
  })
  it('never suggests a near copy of a garment the owner has', () => {
    const { more, gaps } = suggestPurchases(casualWardrobe(), { gender: 'men' })
    const copies = [...more, ...gaps.flatMap(x => x.items)].filter(i => (i.typeId === 'sneakers' && i.hex === '#f5f5f5') || (i.typeId === 'jeans' && i.hex === '#1f2a44'))
    expect(copies).toEqual([])
  })
  it('picks the colour that goes with the most outfits, a neutral when they tie', () => {
    // An all-black wardrobe: a red piece would complete the owner's "black, anthracite and red", but only once.
    const black = [g('top', '#111111', 't-shirts-tops'), g('top', '#1e1e1e', 't-shirts-tops'), g('feet', '#111111', 'sneakers')]
    const gap = suggestPurchases(black, { gender: 'men' }).gaps.find(x => x.style === 'casual' && x.season === 'mild')!
    expect(gap.items.map(i => i.hex)).not.toContain('#d7242e')
  })
  it('suggests the colour that completes one of the owner\'s combinations, and says which', () => {
    // Light grey and off-white are there: the dark red of "grigio chiaro, bianco sporco e rosso scuro" is missing.
    const w = [
      g('top', '#f5f3ef', 't-shirts-tops'), g('top', '#111111', 't-shirts-tops'),
      g('bottom', '#b4b5b2', 'trousers'), g('bottom', '#1f2a44', 'jeans'), g('feet', '#111111', 'sneakers')
    ]
    const red = suggestPurchases(w, { gender: 'men' }).more.find(m => m.hex === '#832026')
    expect(red).toBeDefined()
    expect(red!.palettes).toContain('grigio chiaro, bianco sporco e rosso scuro')
  })

  it('adds colour: at most one neutral, never two purchases of the same colour', () => {
    const { more } = suggestPurchases(casualWardrobe(), { gender: 'men' })
    expect(more.filter(m => isNeutral(m.hex)).length).toBeLessThanOrEqual(1)
    const deltaE = differenceCiede2000()
    for (const [i, a] of more.entries()) for (const b of more.slice(i + 1)) expect(deltaE(a.hex, b.hex)).toBeGreaterThanOrEqual(15)
  })
})
