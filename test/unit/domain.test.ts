import { describe, expect, it } from 'vitest'
import { BODY_ORDER, CATALOGUE, SLOTS, defaultStyles, stylesMeet } from '../../shared/domain'

describe('BODY_ORDER', () => {
  it('places every slot, dresses included, from head to feet', () => {
    expect([...BODY_ORDER].sort()).toEqual([...SLOTS].sort())
    expect(BODY_ORDER.indexOf('dress')).toBeGreaterThan(BODY_ORDER.indexOf('bottom'))
    expect(BODY_ORDER.indexOf('dress')).toBeLessThan(BODY_ORDER.indexOf('feet'))
  })
})

describe('styles', () => {
  it('lets near styles meet and keeps sport away from elegant', () => {
    expect(stylesMeet(['streetwear', 'sport'], ['casual', 'elegant'])).toBe(true)
    expect(stylesMeet(['sport'], ['elegant'])).toBe(false)
    expect(stylesMeet(['minimal'], ['elegant'])).toBe(true)
    expect(stylesMeet(['streetwear'], ['minimal'])).toBe(false)
  })
  it('starts each category with styles', () => {
    for (const c of CATALOGUE) expect(defaultStyles(c.id).length, c.id).toBeGreaterThan(0)
    expect(defaultStyles(null)).toEqual([])
  })
  it('starts leather shoes casual too, so they go with streetwear jeans and cargos', () => {
    for (const id of ['loafers', 'dress-shoes']) expect(stylesMeet(defaultStyles(id), ['streetwear']), id).toBe(true)
  })
})
