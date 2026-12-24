import { describe, expect, it } from 'vitest'
import { clashes, validateOutfit } from '../../shared/outfit/validate'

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
  it('accepts a dress or jumpsuit in place of top and bottom', () => {
    expect(validateOutfit([{ slot: 'intero', garmentId: 'v' }, { slot: 'piedi', garmentId: 's' }])).toEqual({ ok: true, missing: [], duplicates: [] })
  })
  it('still asks for the bottom when there is only a top and no dress', () => {
    expect(validateOutfit([{ slot: 'sopra_base', garmentId: 't' }, { slot: 'piedi', garmentId: 's' }])).toMatchObject({ ok: false, missing: ['sotto'] })
  })
  it('refuses a dress together with a top or a bottom', () => {
    expect(validateOutfit([...base, { slot: 'intero', garmentId: 'v' }])).toMatchObject({ ok: false, duplicates: ['sopra_base', 'sotto'] })
  })
  it('knows which slots cannot share an outfit', () => {
    expect(clashes('intero', 'sotto')).toBe(true)
    expect(clashes('sopra_base', 'intero')).toBe(true)
    expect(clashes('intero', 'piedi')).toBe(false)
    expect(clashes('sopra_base', 'sotto')).toBe(false)
  })
})
