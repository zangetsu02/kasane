import { formatHex } from 'culori'
import { describe, expect, it } from 'vitest'
import type { Slot } from '../../shared/domain'
import { outfitRule, scoreOutfit } from '../../shared/outfit/score'
import type { OutfitGarment } from '../../shared/outfit/generate'

let n = 0
const g = (slot: Slot, hex: string, typeId = 'x'): OutfitGarment =>
  ({ id: `g${n++}`, slot, typeId, colors: [{ hex, weight: 1 }], styles: ['casual'], seasons: ['mild'] })
/** A colour at a given hue of the app's colour wheel (OKLCH), vivid by default. */
const hue = (h: number, c = 0.15, l = 0.62) => formatHex({ mode: 'oklch', l, c, h })
const outfit = (...items: [Slot, string][]) => scoreOutfit(items.map(([s, h]) => g(s, h)))

const NAVY = '#1f2a44', GREY = '#808080', BLACK = '#111111', WHITE = '#f5f5f5', BEIGE = '#d2b48c'
const RED = '#d62828', GREEN = '#228b22', PURPLE = '#800080', LIGHT_BLUE = '#96bee1', ORANGE = '#ff8c00', BLUE = '#3a75c4'
const clash = () => outfit(['top', RED], ['bottom', GREEN], ['feet', PURPLE])

describe('scoreOutfit', () => {
  // The owner's 545 corduroy, Saikuru jacket and GEL-NYC: a brown so dark it reads as a black that does not match.
  const DARK_BROWN = '#2e2721', JACKET_BLACK = '#1b1b1c', GREIGE = '#c3b9b0', BOOT_BROWN = '#86561f'
  it('marks down near-black brown next to black', () => {
    expect(outfit(['outerwear', JACKET_BLACK], ['top', WHITE], ['bottom', DARK_BROWN], ['feet', GREIGE]))
      .toBeLessThan(outfit(['outerwear', JACKET_BLACK], ['top', WHITE], ['bottom', BLACK], ['feet', GREIGE]) - 2)
  })
  it('keeps near-black brown next to black when another warm brown ties it in', () => {
    expect(outfit(['outerwear', JACKET_BLACK], ['top', WHITE], ['bottom', DARK_BROWN], ['feet', BOOT_BROWN]))
      .toBeGreaterThan(outfit(['outerwear', JACKET_BLACK], ['top', WHITE], ['bottom', DARK_BROWN], ['feet', GREIGE]) + 2)
  })
  it('skips a rule the owner turned off', () => {
    const look = [g('outerwear', JACKET_BLACK), g('top', WHITE), g('bottom', DARK_BROWN), g('feet', GREIGE)]
    expect(scoreOutfit(look, { taste: { rulesOff: ['nearBlackBrown'] } }) - scoreOutfit(look)).toBe(3)
  })
  it('marks down a colour pair the owner never wears', () => {
    const look = [g('top', NAVY), g('bottom', BLACK), g('feet', WHITE)]
    expect(scoreOutfit(look, { taste: { pairs: [{ a: 'black', b: 'navy', kind: 'never' }] } })).toBeLessThan(scoreOutfit(look) - 4)
  })
  it('favours a colour pair the owner always likes', () => {
    const look = [g('top', NAVY), g('bottom', BLACK), g('feet', WHITE)]
    expect(scoreOutfit(look, { taste: { pairs: [{ a: 'navy', b: 'black', kind: 'always' }] } })).toBe(scoreOutfit(look) + 1)
  })
  it('needs two garments for a colour pair: one striped shirt is not a pair', () => {
    const shirt: OutfitGarment = { ...g('top', NAVY), colors: [{ hex: NAVY, weight: 0.5 }, { hex: BLACK, weight: 0.5 }] }
    const look = [shirt, g('bottom', GREY), g('feet', WHITE)]
    expect(scoreOutfit(look, { taste: { pairs: [{ a: 'black', b: 'navy', kind: 'never' }] } })).toBe(scoreOutfit(look))
  })
  it('leaves a clearly lighter brown next to black alone', () => {
    expect(outfit(['outerwear', JACKET_BLACK], ['top', WHITE], ['bottom', BOOT_BROWN], ['feet', GREIGE]))
      .toBeGreaterThan(outfit(['outerwear', JACKET_BLACK], ['top', WHITE], ['bottom', DARK_BROWN], ['feet', GREIGE]) + 2)
  })
  it('prefers neutrals with one accent over three loud hues', () => {
    expect(outfit(['top', NAVY], ['bottom', GREY], ['feet', BLACK], ['accessories', RED])).toBeGreaterThan(clash())
  })
  it('prefers tone-on-tone blues over blue with orange', () => {
    expect(outfit(['top', LIGHT_BLUE], ['bottom', NAVY], ['feet', WHITE]))
      .toBeGreaterThan(outfit(['top', LIGHT_BLUE], ['bottom', ORANGE], ['feet', WHITE]))
  })
  it('accepts a complementary pair over three loud hues', () => {
    expect(outfit(['top', BLUE], ['bottom', ORANGE], ['feet', WHITE])).toBeGreaterThan(clash())
  })
  it('penalises a complementary pair spread over more than two garments', () => {
    expect(outfit(['top', BLUE], ['bottom', ORANGE], ['feet', WHITE]))
      .toBeGreaterThan(outfit(['top', BLUE], ['bottom', ORANGE], ['feet', ORANGE], ['outerwear', BLUE]))
  })
  it('scores all neutrals the same as neutrals with one accent', () => {
    expect(outfit(['top', NAVY], ['bottom', GREY], ['feet', WHITE]))
      .toBe(outfit(['top', NAVY], ['bottom', GREY], ['feet', WHITE], ['accessories', RED]))
  })
  it('prefers contrast over everything at the same lightness', () => {
    expect(outfit(['top', BLACK], ['layer', GREY], ['bottom', WHITE], ['feet', BEIGE], ['accessories', BLACK]))
      .toBeGreaterThan(outfit(['top', GREY], ['layer', GREY], ['bottom', GREY], ['feet', GREY], ['accessories', GREY]))
  })
  it('weights a small secondary colour less than the dominant one', () => {
    const accentTrim: OutfitGarment = { ...g('top', NAVY), colors: [{ hex: NAVY, weight: 0.9 }, { hex: GREEN, weight: 0.1 }] }
    const redTop = g('top', RED)
    const rest = [g('bottom', GREY), g('feet', BLACK)]
    // A green trim on a navy top shouldn't make a red-accent outfit a three-hue clash.
    expect(scoreOutfit([accentTrim, ...rest, g('accessories', RED)])).toBeGreaterThan(scoreOutfit([redTop, g('bottom', GREEN), g('feet', PURPLE)]))
  })
})

describe('outfitRule', () => {
  const rule = (...items: [Slot, string][]) => outfitRule(items.map(([s, h]) => g(s, h)))
  it('names an all-neutral outfit', () => {
    expect(rule(['top', NAVY], ['bottom', GREY], ['feet', BLACK])).toEqual({ rule: 'neutrals', colours: [], palette: null })
  })
  it('names the single accent', () => {
    expect(rule(['top', NAVY], ['bottom', GREY], ['feet', BLACK], ['accessories', RED])).toEqual({ rule: 'oneAccent', colours: ['red'], palette: null })
  })
  it('names tone-on-tone when one hue spans two garments at different lightness', () => {
    expect(rule(['top', LIGHT_BLUE], ['bottom', BLUE], ['feet', WHITE])).toMatchObject({ rule: 'toneOnTone', colours: ['light_blue'] })
  })
  it('names a complementary pair', () => {
    expect(rule(['top', BLUE], ['bottom', ORANGE], ['feet', WHITE])).toEqual({ rule: 'complementary', colours: ['blue', 'orange'], palette: null })
  })
  it('names more than two accents', () => {
    expect(rule(['top', RED], ['bottom', GREEN], ['feet', PURPLE])).toEqual({ rule: 'manyAccents', colours: [], palette: null })
  })
})

describe('colour rules from the guide', () => {
  const score = (items: OutfitGarment[], ctx = {}) => scoreOutfit(items, ctx)
  const rule = (items: OutfitGarment[]) => outfitRule(items)

  it('names and rewards a split complementary trio of equal intensity', () => {
    const trio = [g('top', hue(255)), g('bottom', hue(45)), g('feet', hue(105))]
    expect(rule(trio)).toMatchObject({ rule: 'splitComplementary' })
    expect(score(trio)).toBeGreaterThan(score([g('top', hue(255)), g('bottom', hue(330)), g('feet', hue(200))]))
  })
  it('names a triad and wants the three at the same intensity', () => {
    // One big garment each, so only the intensity differs.
    const bright = [g('top', hue(0)), g('head', hue(240)), g('feet', hue(120, 0.15, 0.75)), g('bottom', BLACK)]
    expect(rule(bright)).toMatchObject({ rule: 'triad' })
    const mixed = [g('top', hue(0)), g('head', hue(240, 0.06)), g('feet', hue(120, 0.15, 0.75)), g('bottom', BLACK)]
    expect(score(bright)).toBeGreaterThan(score(mixed))
  })
  it('puts the loud colour on a small garment rather than on two big ones', () => {
    expect(score([g('top', WHITE), g('bottom', BLUE), g('feet', RED)]))
      .toBeGreaterThan(score([g('top', RED), g('bottom', BLUE), g('feet', WHITE)]))
  })
  it('rewards a dark outfit with one strong accent, and says so', () => {
    // Blue, not red: black with red is one of the owner's own combinations and is named as such.
    const dark = [g('outerwear', BLACK), g('top', BLUE), g('bottom', BLACK), g('feet', BLACK)]
    expect(rule(dark)).toEqual({ rule: 'darkAccent', colours: ['blue'], palette: null })
    expect(score(dark)).toBeGreaterThan(score([g('outerwear', GREY), g('top', BLUE), g('bottom', BEIGE), g('feet', WHITE)]))
  })
  it('never pairs a loud red with a loud green', () => {
    expect(score([g('top', RED), g('bottom', GREEN), g('feet', WHITE)])).toBeLessThan(0)
  })
  it('likes a pinned accessory that stands out more than the rest', () => {
    const rest = [g('top', NAVY), g('bottom', GREY), g('feet', WHITE)]
    const loud = g('accessories', RED), soft = g('accessories', '#9b5c5c')
    expect(score([...rest, loud], { pinned: new Set([loud.id]) })).toBeGreaterThan(score([...rest, soft], { pinned: new Set([soft.id]) }))
  })
  it('prefers light colours in the heat and dark ones in the cold', () => {
    const light = [g('top', WHITE), g('bottom', BEIGE), g('feet', WHITE)]
    const dark = [g('top', BLACK), g('bottom', NAVY), g('feet', BLACK)]
    expect(score(light, { season: 'hot' })).toBeGreaterThan(score(dark, { season: 'hot' }))
    expect(score(dark, { season: 'cold' })).toBeGreaterThan(score(light, { season: 'cold' }))
  })
  it('treats jeans, cream and olive as neutrals', () => {
    expect(rule([g('top', RED), g('bottom', '#4a6a8a', 'jeans'), g('feet', WHITE)])).toMatchObject({ rule: 'oneAccent', colours: ['red'] })
    expect(rule([g('top', RED), g('bottom', '#4a6a8a', 'trousers'), g('feet', WHITE)])).not.toEqual({ rule: 'oneAccent', colours: ['red'], palette: null })
    expect(rule([g('top', RED), g('bottom', '#556b2f'), g('feet', '#f3ead3')])).toEqual({ rule: 'oneAccent', colours: ['red'], palette: null })
  })

})

describe('tonal looks the owner likes', () => {
  it('does not mark down a total black look (black knit, wide black trousers, black leather shoes)', () => {
    const black = [g('top', BLACK), g('layer', '#131215'), g('bottom', '#1a1a16'), g('feet', '#151515')]
    const withWhiteTee = [g('top', WHITE), g('layer', '#131215'), g('bottom', '#1a1a16'), g('feet', '#151515')]
    expect(scoreOutfit(black)).toBe(scoreOutfit(withWhiteTee))
  })
  it('still marks down a flat grey look', () => {
    expect(outfit(['top', GREY], ['bottom', GREY], ['feet', GREY])).toBeLessThan(outfit(['top', WHITE], ['bottom', GREY], ['feet', BLACK]))
  })
  it('rewards and names earth tones at different lightness (olive bomber, cream knit, khaki trousers)', () => {
    const earth = [g('outerwear', '#4b5320'), g('layer', '#e8dcc0'), g('bottom', '#a89f7a'), g('feet', BLACK), g('head', GREY)]
    const mixed = [g('outerwear', '#4b5320'), g('layer', '#e8dcc0'), g('bottom', NAVY), g('feet', BLACK), g('head', GREY)]
    expect(scoreOutfit(earth)).toBeGreaterThan(scoreOutfit(mixed))
    expect(outfitRule(earth)).toMatchObject({ rule: 'toneOnTone', colours: ['green'] })
    expect(outfitRule(mixed)).toMatchObject({ rule: 'neutrals' })
  })
  it('does not call jeans with a beige top tonal', () => {
    expect(outfitRule([g('top', BEIGE), g('bottom', '#8a9a7a', 'jeans'), g('feet', WHITE)])).toMatchObject({ rule: 'neutrals' })
  })
})

describe('statement pieces and fit', () => {
  const look = (over: Partial<Record<'top' | 'layer' | 'bottom', Partial<OutfitGarment>>>) => scoreOutfit([
    { ...g('layer', BLACK), ...over.layer }, { ...g('top', WHITE), ...over.top }, { ...g('bottom', GREY), ...over.bottom }, g('feet', BLACK)
  ])
  it('marks down two patterned pieces that both show', () => {
    expect(look({ layer: { pattern: 'camo' }, bottom: { pattern: 'check' } })).toBeLessThan(look({ layer: { pattern: 'camo' } }))
  })
  it('lets a graphic tee hide under a sweatshirt without counting as a second statement', () => {
    expect(look({ layer: { pattern: 'camo' }, top: { pattern: 'graphic' } })).toBe(look({ layer: { pattern: 'camo' } }))
  })
  it('counts a check shirt under a knit and a coat: collar, hem and cuffs still show the pattern', () => {
    const coated = (top: Partial<OutfitGarment>) => scoreOutfit([
      g('outerwear', BLACK), { ...g('layer', BLACK), pattern: 'graphic' }, { ...g('top', WHITE), ...top }, g('bottom', GREY), g('feet', BLACK)
    ])
    expect(coated({ pattern: 'check' })).toBeLessThanOrEqual(coated({}) - 3)
  })
  it('marks two statements down by more than a tried colour combination adds', () => {
    expect(look({ layer: { pattern: 'camo' }, bottom: { pattern: 'check' } })).toBeLessThanOrEqual(look({ layer: { pattern: 'camo' } }) - 3)
  })
  it('prefers wide trousers, the way the owner wears them', () => {
    expect(look({ bottom: { fit: 'wide' } })).toBeGreaterThan(look({ bottom: { fit: 'slim' } }))
    expect(look({ bottom: { fit: 'slim' } })).toBe(look({}))
  })
})
