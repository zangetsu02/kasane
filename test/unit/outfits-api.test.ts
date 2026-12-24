import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { garments } from '../../server/database/schema'
import { useDb } from '../../server/utils/db'
import { deleteGarment } from '../../server/utils/garments'
import type { HttpError } from '../../server/utils/http'
import { createOutfit, deleteOutfit, generate, listOutfits, updateOutfit } from '../../server/utils/outfits'
import { writeImage } from '../../server/utils/storage'
import type { Slot } from '../../shared/domain'
import { useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

const TYPE: Partial<Record<Slot, string>> = { top: 't-shirts-tops', bottom: 'jeans', feet: 'sneakers', outerwear: 'blazers' }
async function seed(id: string, slot: Slot, hex = '#808080', status: 'ready' | 'review' = 'ready') {
  const originalPath = await writeImage(id, 'original.jpg', Buffer.from('x'))
  useDb().insert(garments).values({
    id, status, slot, typeId: TYPE[slot], originalPath, colors: [{ hex, weight: 1 }],
    styles: ['casual'], seasons: ['mild'], createdAt: Date.now()
  }).run()
}
const basic = async () => {
  await seed('t', 'top', '#f5f5f5')
  await seed('p', 'bottom', '#1f2a44')
  await seed('s', 'feet', '#111111')
}
const items = (...pairs: [Slot, string][]) => pairs.map(([slot, garmentId]) => ({ slot, garmentId }))
const httpError = (fn: () => unknown) => { try { fn() } catch (e) { return e as HttpError } throw new Error('did not throw') }

describe('outfits', () => {
  it('rejects two bottoms', async () => {
    await basic()
    await seed('p2', 'bottom')
    const e = httpError(() => createOutfit({ origin: 'manual', items: items(['top', 't'], ['bottom', 'p'], ['bottom', 'p2'], ['feet', 's']) }))
    expect(e.statusCode).toBe(422)
  })

  it('rejects a garment that is still in review', async () => {
    await basic()
    await seed('draft', 'top', '#ffffff', 'review')
    expect(httpError(() => createOutfit({ origin: 'manual', items: items(['top', 'draft'], ['bottom', 'p'], ['feet', 's']) })).statusCode).toBe(422)
  })

  it('rejects an item whose slot differs from the garment slot', async () => {
    await basic()
    expect(httpError(() => createOutfit({ origin: 'manual', items: items(['top', 'p'], ['bottom', 't'], ['feet', 's']) })).statusCode).toBe(422)
  })

  it('saves and lists an outfit with its garments', async () => {
    await basic()
    const o = createOutfit({ origin: 'generated', style: 'casual', season: 'mild', items: items(['top', 't'], ['bottom', 'p'], ['feet', 's']) })
    const [listed] = listOutfits()
    expect(listed).toMatchObject({ id: o.id, origin: 'generated', incomplete: false })
    expect(listed!.garments.map(g => g.id).sort()).toEqual(['p', 's', 't'])
  })

  it('lists only the outfits that wear a given garment', async () => {
    await basic()
    await seed('t2', 'top', '#000000')
    const withT = createOutfit({ origin: 'manual', items: items(['top', 't'], ['bottom', 'p'], ['feet', 's']) })
    createOutfit({ origin: 'manual', items: items(['top', 't2'], ['bottom', 'p'], ['feet', 's']) })
    expect(listOutfits('t').map(o => o.id)).toEqual([withT.id])
    expect(listOutfits('p')).toHaveLength(2)
  })

  it('marks an outfit incomplete after one of its garments is deleted', async () => {
    await basic()
    createOutfit({ origin: 'manual', items: items(['top', 't'], ['bottom', 'p'], ['feet', 's']) })
    await deleteGarment('s')
    expect(listOutfits()[0]).toMatchObject({ incomplete: true })
  })

  it('updates and deletes', async () => {
    await basic()
    await seed('s2', 'feet', '#f5f5f5')
    const o = createOutfit({ origin: 'manual', items: items(['top', 't'], ['bottom', 'p'], ['feet', 's']) })
    updateOutfit(o.id, { name: 'Ufficio', origin: 'manual', items: items(['top', 't'], ['bottom', 'p'], ['feet', 's2']) })
    expect(listOutfits()[0]).toMatchObject({ name: 'Ufficio' })
    expect(listOutfits()[0]!.garments.map(g => g.id)).toContain('s2')
    deleteOutfit(o.id)
    expect(listOutfits()).toHaveLength(0)
  })
})

describe('generate', () => {
  it('asks for style and season when they are missing', () => {
    expect(httpError(() => generate({ style: 'casual' }))).toMatchObject({ statusCode: 422, message: 'occasionRequired' })
  })

  it('reports missing required slots on an empty wardrobe', () => {
    expect(generate({ style: 'casual', season: 'mild' })).toMatchObject({ proposals: [], missing: ['top', 'bottom', 'feet'] })
  })

  it('returns proposals with garment dtos and keys, ignoring drafts', async () => {
    await basic()
    await seed('draft', 'top', '#d62828', 'review')
    const r = generate({ style: 'casual', season: 'mild' })
    expect(r.proposals[0]!.garments.map(g => g.id).sort()).toEqual(['p', 's', 't'])
    expect(r.proposals[0]!.key).toBe('p,s,t')
  })
  it('swaps one garment: the others stay pinned and the avoided one is not offered', async () => {
    await basic()
    await seed('t2', 'top', '#1f2a44')
    const r = generate({ style: 'casual', season: 'mild', keep: ['p', 's'], avoid: ['t'], swapSlot: 'top' })
    expect(r.proposals.map(p => p.key)).toEqual(['p,s,t2'])
  })
})
