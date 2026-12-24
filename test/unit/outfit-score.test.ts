import { describe, expect, it } from 'vitest'
import type { Slot } from '../../shared/domain'
import { outfitRule, scoreOutfit } from '../../shared/outfit/score'
import type { OutfitGarment } from '../../shared/outfit/generate'

let n = 0
const g = (slot: Slot, hex: string): OutfitGarment =>
  ({ id: `g${n++}`, slot, typeId: 'x', colors: [{ hex, weight: 1 }], formality: ['casual'], seasons: ['mezza'] })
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
