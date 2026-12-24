import { describe, expect, it } from 'vitest'
import { addGarment, clashes, validateOutfit } from '../../shared/outfit/validate'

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

describe('addGarment', () => {
  const top = { id: 't', slot: 'sopra_base' as const }
  const bottom = { id: 'p', slot: 'sotto' as const }
  const dress = { id: 'd', slot: 'intero' as const }
  const bag = { id: 'b', slot: 'accessori' as const }
  const belt = { id: 'c', slot: 'accessori' as const }

  it('replaces the garment in the same slot', () => {
    expect(addGarment([top, bottom], { id: 't2', slot: 'sopra_base' }).map(g => g.id)).toEqual(['p', 't2'])
  })
  it('lets a dress replace top and bottom, and a top replace the dress', () => {
    expect(addGarment([top, bottom, bag], dress).map(g => g.id)).toEqual(['b', 'd'])
    expect(addGarment([dress, bag], top).map(g => g.id)).toEqual(['b', 't'])
  })
  it('adds accessories up, never twice', () => {
    expect(addGarment(addGarment([top], bag), belt).map(g => g.id)).toEqual(['t', 'b', 'c'])
    expect(addGarment([top, bag], bag).map(g => g.id)).toEqual(['t', 'b'])
  })
})
