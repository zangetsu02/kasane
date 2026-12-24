import { describe, expect, it } from 'vitest'
import { validateOutfit } from '../../shared/outfit/validate'

const base = [{ slot: 'sopra_base', garmentId: 't' }, { slot: 'sotto', garmentId: 'p' }, { slot: 'piedi', garmentId: 's' }] as const

describe('validateOutfit', () => {
  it('accepts the three required slots', () => {
    expect(validateOutfit([...base])).toEqual({ ok: true, missing: [], duplicates: [] })
  })
  it('flags two garments in a single slot', () => {
    expect(validateOutfit([...base, { slot: 'sotto', garmentId: 'p2' }])).toMatchObject({ ok: false, duplicates: ['sotto'] })
  })
  it('flags a missing required slot', () => {
    expect(validateOutfit(base.filter(i => i.slot !== 'piedi'))).toMatchObject({ ok: false, missing: ['piedi'] })
  })
  it('allows several accessories', () => {
    const acc = ['a', 'b', 'c'].map(garmentId => ({ slot: 'accessori' as const, garmentId }))
    expect(validateOutfit([...base, ...acc]).ok).toBe(true)
  })
})
