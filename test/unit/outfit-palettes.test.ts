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
    expect(outfitRule(o)).toMatchObject({ rule: 'own', palette: { name: 'greyOffWhiteDarkRed' } })
  })

  it('recognises a dictionary combination and names its number', () => {
    const [first] = WADA_PALETTES
    const o = dress(['top', first!.colors[0]!], ['bottom', first!.colors[1]!], ['feet', '#f5f5f5'])
    expect(matchPalette(o)?.name).toMatch(/Wada n\. \d+$/)
    expect(outfitRule(o).palette?.name).toMatch(/Wada n\. \d+$/)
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

  it('does not count a colour only the shoes carry, nor one hidden under two layers', () => {
    // The owner's report: black jacket, burgundy hoodie, white tee underneath, navy jeans, light grey sneakers.
    const o = dress(['outerwear', '#303030'], ['layer', '#692f38'], ['top', '#ffffff'], ['bottom', '#0d1d4f'], ['feet', '#b4b5b2'])
    expect(matchPalette(o)).toBeNull()
  })

  it('needs the palette to make most of the outfit: neutrals outside it only in small amounts', () => {
    // Light grey jacket, off-white tee, burgundy trousers: the palette is the outfit, black sneakers are a detail.
    expect(matchPalette(dress(['outerwear', '#b4b5b2'], ['top', '#f5f3ef'], ['bottom', '#832026'], ['feet', '#111111']))?.own).toBe(true)
    // Same three colours, but a big black coat and black trousers make the look: not the owner's combination.
    const black = dress(['outerwear', '#111111'], ['layer', '#832026'], ['top', '#f5f3ef'], ['bottom', '#111111'], ['feet', '#b4b5b2'])
    expect(matchPalette(black)?.name).not.toBe('grigio chiaro, bianco sporco e rosso scuro')
  })
})

