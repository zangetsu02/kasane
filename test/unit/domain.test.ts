import { describe, expect, it } from 'vitest'
import { BODY_ORDER, CATALOGUE, SLOTS, defaultStyles, stylesMeet } from '../../shared/domain'

describe('BODY_ORDER', () => {
  it('places every slot, dresses included, from head to feet', () => {
    expect([...BODY_ORDER].sort()).toEqual([...SLOTS].sort())
    expect(BODY_ORDER.indexOf('intero')).toBeGreaterThan(BODY_ORDER.indexOf('sotto'))
    expect(BODY_ORDER.indexOf('intero')).toBeLessThan(BODY_ORDER.indexOf('piedi'))
  })
})

describe('styles', () => {
  it('lets near styles meet and keeps sport away from elegante', () => {
    expect(stylesMeet(['streetwear', 'sport'], ['casual', 'elegante'])).toBe(true)
    expect(stylesMeet(['sport'], ['elegante'])).toBe(false)
    expect(stylesMeet(['minimal'], ['elegante'])).toBe(true)
    expect(stylesMeet(['streetwear'], ['minimal'])).toBe(false)
  })
  it('starts each category with styles', () => {
    for (const c of CATALOGUE) expect(defaultStyles(c.id).length, c.id).toBeGreaterThan(0)
    expect(defaultStyles(null)).toEqual([])
  })
})
