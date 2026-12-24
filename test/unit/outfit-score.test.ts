import { formatHex } from 'culori'
import { describe, expect, it } from 'vitest'
import type { Slot } from '../../shared/domain'
import { outfitRule, scoreOutfit } from '../../shared/outfit/score'
import type { OutfitGarment } from '../../shared/outfit/generate'

let n = 0
const g = (slot: Slot, hex: string, typeId = 'x'): OutfitGarment =>
  ({ id: `g${n++}`, slot, typeId, colors: [{ hex, weight: 1 }], styles: ['casual'], seasons: ['mezza'] })
/** A colour at a given hue of the app's colour wheel (OKLCH), vivid by default. */
const hue = (h: number, c = 0.15, l = 0.62) => formatHex({ mode: 'oklch', l, c, h })
const outfit = (...items: [Slot, string][]) => scoreOutfit(items.map(([s, h]) => g(s, h)))

const NAVY = '#1f2a44', GREY = '#808080', BLACK = '#111111', WHITE = '#f5f5f5', BEIGE = '#d2b48c'
const RED = '#d62828', GREEN = '#228b22', PURPLE = '#800080', LIGHT_BLUE = '#96bee1', ORANGE = '#ff8c00', BLUE = '#3a75c4'
const clash = () => outfit(['sopra_base', RED], ['sotto', GREEN], ['piedi', PURPLE])

describe('scoreOutfit', () => {
  it('prefers neutrals with one accent over three loud hues', () => {
    expect(outfit(['sopra_base', NAVY], ['sotto', GREY], ['piedi', BLACK], ['accessori', RED])).toBeGreaterThan(clash())
  })
  it('prefers tone-on-tone blues over blue with orange', () => {
    expect(outfit(['sopra_base', LIGHT_BLUE], ['sotto', NAVY], ['piedi', WHITE]))
      .toBeGreaterThan(outfit(['sopra_base', LIGHT_BLUE], ['sotto', ORANGE], ['piedi', WHITE]))
  })
  it('accepts a complementary pair over three loud hues', () => {
    expect(outfit(['sopra_base', BLUE], ['sotto', ORANGE], ['piedi', WHITE])).toBeGreaterThan(clash())
  })
  it('penalises a complementary pair spread over more than two garments', () => {
    expect(outfit(['sopra_base', BLUE], ['sotto', ORANGE], ['piedi', WHITE]))
      .toBeGreaterThan(outfit(['sopra_base', BLUE], ['sotto', ORANGE], ['piedi', ORANGE], ['capospalla', BLUE]))
  })
  it('scores all neutrals the same as neutrals with one accent', () => {
    expect(outfit(['sopra_base', NAVY], ['sotto', GREY], ['piedi', WHITE]))
      .toBe(outfit(['sopra_base', NAVY], ['sotto', GREY], ['piedi', WHITE], ['accessori', RED]))
  })
  it('prefers contrast over everything at the same lightness', () => {
    expect(outfit(['sopra_base', BLACK], ['sopra_strato', GREY], ['sotto', WHITE], ['piedi', BEIGE], ['accessori', BLACK]))
      .toBeGreaterThan(outfit(['sopra_base', GREY], ['sopra_strato', GREY], ['sotto', GREY], ['piedi', GREY], ['accessori', GREY]))
  })
  it('weights a small secondary colour less than the dominant one', () => {
    const accentTrim: OutfitGarment = { ...g('sopra_base', NAVY), colors: [{ hex: NAVY, weight: 0.9 }, { hex: GREEN, weight: 0.1 }] }
    const redTop = g('sopra_base', RED)
    const rest = [g('sotto', GREY), g('piedi', BLACK)]
    // A green trim on a navy top shouldn't make a red-accent outfit a three-hue clash.
    expect(scoreOutfit([accentTrim, ...rest, g('accessori', RED)])).toBeGreaterThan(scoreOutfit([redTop, g('sotto', GREEN), g('piedi', PURPLE)]))
  })
})

describe('outfitRule', () => {
  const rule = (...items: [Slot, string][]) => outfitRule(items.map(([s, h]) => g(s, h)))
  it('names an all-neutral outfit', () => {
    expect(rule(['sopra_base', NAVY], ['sotto', GREY], ['piedi', BLACK])).toBe('Solo neutri')
  })
  it('names the single accent', () => {
    expect(rule(['sopra_base', NAVY], ['sotto', GREY], ['piedi', BLACK], ['accessori', RED])).toBe('Neutri e un accento rosso')
  })
  it('names tone-on-tone when one hue spans two garments at different lightness', () => {
    expect(rule(['sopra_base', LIGHT_BLUE], ['sotto', BLUE], ['piedi', WHITE])).toBe('Tono su tono azzurro')
  })
  it('names a complementary pair', () => {
    expect(rule(['sopra_base', BLUE], ['sotto', ORANGE], ['piedi', WHITE])).toBe('Complementari: blu e arancione')
  })
  it('names more than two accents', () => {
    expect(rule(['sopra_base', RED], ['sotto', GREEN], ['piedi', PURPLE])).toBe('Più accenti')
  })
})

describe('colour rules from the guide', () => {
  const score = (items: OutfitGarment[], ctx = {}) => scoreOutfit(items, ctx)
  const rule = (items: OutfitGarment[]) => outfitRule(items)

  it('names and rewards a split complementary trio of equal intensity', () => {
    const trio = [g('sopra_base', hue(255)), g('sotto', hue(45)), g('piedi', hue(105))]
    expect(rule(trio)).toMatch(/^Complementari divergenti: /)
    expect(score(trio)).toBeGreaterThan(score([g('sopra_base', hue(255)), g('sotto', hue(330)), g('piedi', hue(200))]))
  })
  it('names a triad and wants the three at the same intensity', () => {
    // One big garment each, so only the intensity differs.
    const bright = [g('sopra_base', hue(0)), g('testa', hue(240)), g('piedi', hue(120, 0.15, 0.75)), g('sotto', BLACK)]
    expect(rule(bright)).toMatch(/^Triade: /)
    const mixed = [g('sopra_base', hue(0)), g('testa', hue(240, 0.06)), g('piedi', hue(120, 0.15, 0.75)), g('sotto', BLACK)]
    expect(score(bright)).toBeGreaterThan(score(mixed))
  })
  it('puts the loud colour on a small garment rather than on two big ones', () => {
    expect(score([g('sopra_base', WHITE), g('sotto', BLUE), g('piedi', RED)]))
      .toBeGreaterThan(score([g('sopra_base', RED), g('sotto', BLUE), g('piedi', WHITE)]))
  })
  it('rewards a dark outfit with one strong accent, and says so', () => {
    const dark = [g('capospalla', BLACK), g('sopra_base', RED), g('sotto', BLACK), g('piedi', BLACK)]
    expect(rule(dark)).toBe('Scuro con accento rosso')
    expect(score(dark)).toBeGreaterThan(score([g('capospalla', GREY), g('sopra_base', RED), g('sotto', BEIGE), g('piedi', WHITE)]))
  })
  it('never pairs a loud red with a loud green', () => {
    expect(score([g('sopra_base', RED), g('sotto', GREEN), g('piedi', WHITE)])).toBeLessThan(0)
  })
  it('likes a pinned accessory that stands out more than the rest', () => {
    const rest = [g('sopra_base', NAVY), g('sotto', GREY), g('piedi', WHITE)]
    const loud = g('accessori', RED), soft = g('accessori', '#9b5c5c')
    expect(score([...rest, loud], { pinned: new Set([loud.id]) })).toBeGreaterThan(score([...rest, soft], { pinned: new Set([soft.id]) }))
  })
  it('prefers light colours in the heat and dark ones in the cold', () => {
    const light = [g('sopra_base', WHITE), g('sotto', BEIGE), g('piedi', WHITE)]
    const dark = [g('sopra_base', BLACK), g('sotto', NAVY), g('piedi', BLACK)]
    expect(score(light, { season: 'caldo' })).toBeGreaterThan(score(dark, { season: 'caldo' }))
    expect(score(dark, { season: 'freddo' })).toBeGreaterThan(score(light, { season: 'freddo' }))
  })
  it('treats jeans, cream and olive as neutrals', () => {
    expect(rule([g('sopra_base', RED), g('sotto', '#4a6a8a', 'jeans'), g('piedi', WHITE)])).toBe('Neutri e un accento rosso')
    expect(rule([g('sopra_base', RED), g('sotto', '#4a6a8a', 'pantaloni'), g('piedi', WHITE)])).not.toBe('Neutri e un accento rosso')
    expect(rule([g('sopra_base', RED), g('sotto', '#556b2f'), g('piedi', '#f3ead3')])).toBe('Neutri e un accento rosso')
  })
})
