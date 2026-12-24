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
    ['#000000', 'black'],
    ['#f5f5f5', 'white'],
    ['#808080', 'grey'],
    ['#1f2a44', 'navy'],
    ['#202231', 'navy'], // raw denim: a violet-leaning navy, not a grey
    ['#252b32', 'grey'], // charcoal with a hint of blue stays grey
    ['#d2b48c', 'beige'],
    ['#5c4033', 'brown'],
    ['#228b22', 'green'],
    ['#d62828', 'red'],
    ['#add8e6', 'light_blue'],
    ['#ff8c00', 'orange'],
    ['#96bee1', 'light_blue'], // light blue shirt: blue hue but light
    ['#4169e1', 'blue'],
    ['#4e1d4c', 'purple'], // plum: pink hue, but dark pinks read as purple
    ['#efacc9', 'pink']
  ])('%s → %s', (hex, expected) => expect(colorFamily(hex)).toBe(expected))
})
