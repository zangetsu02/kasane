import { describe, expect, it } from 'vitest'
import type { Slot } from '../../shared/domain'
import { placeOutfit } from '../../shared/outfit/figure'

const g = (id: string, slot: Slot, typeId: string) => ({ id, slot, typeId })
const boxOf = (gs: ReturnType<typeof g>[], id: string) => placeOutfit(gs).find(p => p.garment.id === id)!.box
const hem = (b: { top: number, height: number }) => b.top + b.height

describe('placeOutfit', () => {
  it('lays the top over the waistband and the shoes over the hem', () => {
    const gs = [g('t', 'top', 't-shirts-tops'), g('b', 'bottom', 'trousers'), g('f', 'feet', 'sneakers')]
    const top = boxOf(gs, 't'), bottom = boxOf(gs, 'b'), feet = boxOf(gs, 'f')
    expect(hem(top)).toBeGreaterThan(bottom.top)
    expect(top.z).toBeGreaterThan(bottom.z)
    expect(feet.top).toBeLessThan(hem(bottom))
    expect(feet.z).toBeGreaterThan(bottom.z)
  })

  it('gives every category its length: a coat longer than a jacket, shorts shorter than trousers, boots taller than sneakers', () => {
    const coat = boxOf([g('c', 'outerwear', 'coats')], 'c'), jacket = boxOf([g('j', 'outerwear', 'jackets')], 'j')
    expect(hem(coat)).toBeGreaterThan(hem(jacket) + 10)
    expect(boxOf([g('s', 'bottom', 'shorts')], 's').height).toBeLessThan(boxOf([g('t', 'bottom', 'trousers')], 't').height / 2 + 1)
    expect(boxOf([g('b', 'feet', 'boots')], 'b').height).toBeGreaterThan(boxOf([g('s', 'feet', 'sneakers')], 's').height)
  })

  it('puts the outer layer in front, the inner ones peeking out on the right', () => {
    const gs = [g('t', 'top', 't-shirts-tops'), g('l', 'layer', 'sweatshirts'), g('o', 'outerwear', 'jackets')]
    const [o, l, t] = ['o', 'l', 't'].map(id => boxOf(gs, id))
    expect(o!.z).toBeGreaterThan(l!.z)
    expect(l!.z).toBeGreaterThan(t!.z)
    expect(o!.left).toBeLessThan(l!.left)
    expect(l!.left).toBeLessThan(t!.left)
  })

  it('leaves accessories out of the body and keeps unknown categories at the slot length', () => {
    const placed = placeOutfit([g('a', 'accessories', 'belts'), g('x', 'top', 'something-new')])
    expect(placed.map(p => p.garment.id)).toEqual(['x'])
  })
})
