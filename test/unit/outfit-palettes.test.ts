import { describe, expect, it } from 'vitest'
import type { Slot } from '../../shared/domain'
import type { OutfitGarment } from '../../shared/outfit/generate'
import { matchPalette, OWN_PALETTES, WADA_PALETTES } from '../../shared/outfit/palettes'
import { outfitRule, scoreOutfit } from '../../shared/outfit/score'

let n = 0
const g = (slot: Slot, hex: string): OutfitGarment =>
  ({ id: `p${n++}`, slot, typeId: 'x', colors: [{ hex, weight: 1 }], styles: ['casual'], seasons: ['mild'] })
const dress = (...items: [Slot, string][]) => items.map(([s, h]) => g(s, h))

describe('colour palettes', () => {
  it('carries the 348 combinations of the dictionary and the owner\'s own', () => {
    expect(WADA_PALETTES).toHaveLength(348)
    expect(WADA_PALETTES.every(p => p.colors.length >= 2 && p.colors.length <= 4)).toBe(true)
    expect(OWN_PALETTES.length).toBeGreaterThanOrEqual(4)
  })

  it('recognises an owner combination with close, not identical, colours', () => {
    // Light grey, off-white and dark red, as in the owner's screenshot, a few shades off.
    const o = dress(['layer', '#b0b2ae'], ['top', '#f2f0ea'], ['bottom', '#7e1f25'], ['feet', '#111111'])
    expect(outfitRule(o)).toBe('Abbinamento tuo: grigio chiaro, bianco sporco e rosso scuro')
  })

  it('recognises a dictionary combination and names its number', () => {
    const [first] = WADA_PALETTES
    const o = dress(['top', first!.colors[0]!], ['bottom', first!.colors[1]!], ['feet', '#f5f5f5'])
    expect(matchPalette(o)?.name).toMatch(/Wada n\. \d+$/)
    expect(outfitRule(o)).toMatch(/Wada n\. \d+$/)
  })

  it('needs every colour of the palette in the outfit', () => {
    // Only two of the three colours of "brown, yellow, dark green".
    expect(matchPalette(dress(['top', '#e5dd34'], ['bottom', '#3c6333'], ['feet', '#f5f5f5']))?.own ?? false).toBe(false)
  })

  it('refuses a palette when the outfit has an accent outside it', () => {
    const o = dress(['layer', '#b4b5b2'], ['top', '#f5f3ef'], ['bottom', '#832026'], ['feet', '#2a7fd4'])
    expect(matchPalette(o)?.own ?? false).toBe(false)
  })

  it('scores a matched combination above the same outfit with one colour off the palette', () => {
    const own = dress(['top', '#6c5744'], ['layer', '#e5dd34'], ['bottom', '#3c6333'], ['feet', '#111111'])
    const off = dress(['top', '#6c5744'], ['layer', '#e5dd34'], ['bottom', '#7a3fb0'], ['feet', '#111111'])
    expect(scoreOutfit(own)).toBeGreaterThan(scoreOutfit(off))
  })
})
