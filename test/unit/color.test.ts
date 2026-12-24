import { describe, expect, it } from 'vitest'
import { colorFamily, isNeutral } from '../../shared/color'

describe('isNeutral', () => {
  it.each([
    ['#1f2a44', true], // navy
    ['#000000', true],
    ['#d2b48c', true], // beige
    ['#5c4033', true], // brown
    ['#f3e5c0', true], // cream: light, low-chroma yellow, inside the beige range
    ['#d62828', false],
    ['#228b22', false]
  ])('%s → %s', (hex, expected) => expect(isNeutral(hex)).toBe(expected))
})

describe('colorFamily', () => {
  it.each([
    ['#000000', 'nero'],
    ['#f5f5f5', 'bianco'],
    ['#808080', 'grigio'],
    ['#1f2a44', 'blu_scuro'],
    ['#d2b48c', 'beige'],
    ['#5c4033', 'marrone'],
    ['#228b22', 'verde'],
    ['#d62828', 'rosso'],
    ['#add8e6', 'azzurro'],
    ['#ff8c00', 'arancione'],
    ['#96bee1', 'azzurro'], // light blue shirt: blue hue but light
    ['#4169e1', 'blu']
  ])('%s → %s', (hex, expected) => expect(colorFamily(hex)).toBe(expected))
})
