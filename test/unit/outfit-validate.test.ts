import { describe, expect, it } from 'vitest'
import { addGarment, clashes, validateOutfit } from '../../shared/outfit/validate'

const base = [{ slot: 'top', garmentId: 't' }, { slot: 'bottom', garmentId: 'p' }, { slot: 'feet', garmentId: 's' }] as const

describe('validateOutfit', () => {
  it('accepts the three required slots', () => {
    expect(validateOutfit([...base])).toEqual({ ok: true, missing: [], duplicates: [] })
  })
  it('flags two garments in a single slot', () => {
    expect(validateOutfit([...base, { slot: 'bottom', garmentId: 'p2' }])).toMatchObject({ ok: false, duplicates: ['bottom'] })
  })
  it('flags a missing required slot', () => {
    expect(validateOutfit(base.filter(i => i.slot !== 'feet'))).toMatchObject({ ok: false, missing: ['feet'] })
  })
  it('accepts a sweater or sweatshirt worn without a top underneath', () => {
    const noTop = base.filter(i => i.slot !== 'top')
    expect(validateOutfit([...noTop, { slot: 'layer', garmentId: 'l1' }])).toEqual({ ok: true, missing: [], duplicates: [] })
    expect(validateOutfit(noTop)).toMatchObject({ ok: false, missing: ['top'] })
  })
  it('allows several accessories', () => {
    const acc = ['a', 'b', 'c'].map(garmentId => ({ slot: 'accessories' as const, garmentId }))
    expect(validateOutfit([...base, ...acc]).ok).toBe(true)
  })
  it('accepts a dress or jumpsuit in place of top and bottom', () => {
    expect(validateOutfit([{ slot: 'dress', garmentId: 'v' }, { slot: 'feet', garmentId: 's' }])).toEqual({ ok: true, missing: [], duplicates: [] })
  })
  it('still asks for the bottom when there is only a top and no dress', () => {
    expect(validateOutfit([{ slot: 'top', garmentId: 't' }, { slot: 'feet', garmentId: 's' }])).toMatchObject({ ok: false, missing: ['bottom'] })
  })
  it('refuses a dress together with a top or a bottom', () => {
    expect(validateOutfit([...base, { slot: 'dress', garmentId: 'v' }])).toMatchObject({ ok: false, duplicates: ['top', 'bottom'] })
  })
  it('knows which slots cannot share an outfit', () => {
    expect(clashes('dress', 'bottom')).toBe(true)
    expect(clashes('top', 'dress')).toBe(true)
    expect(clashes('dress', 'feet')).toBe(false)
    expect(clashes('top', 'bottom')).toBe(false)
  })
})

describe('addGarment', () => {
  const top = { id: 't', slot: 'top' as const }
  const bottom = { id: 'p', slot: 'bottom' as const }
  const dress = { id: 'd', slot: 'dress' as const }
  const bag = { id: 'b', slot: 'accessories' as const }
  const belt = { id: 'c', slot: 'accessories' as const }

  it('replaces the garment in the same slot', () => {
    expect(addGarment([top, bottom], { id: 't2', slot: 'top' }).map(g => g.id)).toEqual(['p', 't2'])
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
