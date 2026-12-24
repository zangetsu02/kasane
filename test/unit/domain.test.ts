import { describe, expect, it } from 'vitest'
import { BODY_ORDER, SLOTS } from '../../shared/domain'

describe('BODY_ORDER', () => {
  it('places every slot, dresses included, from head to feet', () => {
    expect([...BODY_ORDER].sort()).toEqual([...SLOTS].sort())
    expect(BODY_ORDER.indexOf('intero')).toBeGreaterThan(BODY_ORDER.indexOf('sotto'))
    expect(BODY_ORDER.indexOf('intero')).toBeLessThan(BODY_ORDER.indexOf('piedi'))
  })
})
