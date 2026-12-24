import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { garments } from '../../server/database/schema'
import { useDb } from '../../server/utils/db'
import { countGarments, createGarment, createType, deleteGarment, listGarments, listTypes, patchGarment, retryGarment } from '../../server/utils/garments'
import { CATALOGUE } from '../../shared/domain'
import { garmentQuerySchema } from '../../shared/schemas'
import type { HttpError } from '../../server/utils/http'
import { enqueue } from '../../server/utils/queue'
import { writeImage } from '../../server/utils/storage'
import { useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

const noQueue = { removeBg: async (b: Buffer) => b }
async function seed(id: string, over: Partial<typeof garments.$inferInsert> = {}) {
  const originalPath = await writeImage(id, 'original.jpg', Buffer.from('x'))
  useDb().insert(garments).values({
    id, status: 'review', originalPath, cutoutPath: `${id}/cutout.webp`, thumbPath: `${id}/thumb.webp`,
    colors: [{ hex: '#ffffff', weight: 0.6 }, { hex: '#1f2a44', weight: 0.4 }], createdAt: Date.now(), ...over
  }).run()
}
const row = (id: string) => useDb().select().from(garments).where(eq(garments.id, id)).get()!
const httpError = (fn: () => unknown) => { try { fn() } catch (e) { return e as HttpError } throw new Error('did not throw') }

describe('patchGarment', () => {
  it('refuses to confirm without seasons', async () => {
    await seed('g1')
    const e = httpError(() => patchGarment('g1', { typeId: 'jeans', styles: ['casual'], confirm: true }))
    expect(e.statusCode).toBe(422)
    expect(e.data.fields.seasons).toBe('seasonRequired')
  })

  it('reports every missing field at once when confirming an empty form', async () => {
    await seed('g1')
    const e = httpError(() => patchGarment('g1', { styles: [], seasons: [], confirm: true }))
    expect(Object.keys(e.data.fields).sort()).toEqual(['seasons', 'styles', 'typeId'])
  })

  it('confirms with the slot taken from the type', async () => {
    await seed('g1')
    patchGarment('g1', { typeId: 'jeans', styles: ['casual', 'minimal'], seasons: ['mild'], confirm: true })
    expect(row('g1')).toMatchObject({ status: 'ready', slot: 'bottom', styles: ['casual', 'minimal'] })
    expect(row('g1').confirmedAt).toBeTypeOf('number')
  })

  it('updates the slot when the type of a ready garment changes', async () => {
    await seed('g1', { status: 'ready', typeId: 'jeans', slot: 'bottom', styles: ['casual'], seasons: ['hot'] })
    patchGarment('g1', { typeId: 'sneakers' })
    expect(row('g1')).toMatchObject({ status: 'ready', slot: 'feet' })
  })

  it('rejects colours whose weights do not sum to 1', async () => {
    await seed('g1')
    expect(httpError(() => patchGarment('g1', { colors: [{ hex: '#ffffff', weight: 0.5 }] })).statusCode).toBe(422)
  })

  it('returns 404 for an unknown garment', () => {
    expect(httpError(() => patchGarment('nope', { notes: 'x' })).statusCode).toBe(404)
  })
})

describe('AI marks', () => {
  it('drops the mark of a field the owner saves and keeps the others', async () => {
    await seed('g1', { status: 'review', typeId: 'jeans', slot: 'bottom', pattern: 'graphic', fit: 'wide', suggested: ['typeId', 'pattern', 'fit'] })
    patchGarment('g1', { pattern: 'solid', fit: 'wide' })
    expect(row('g1').suggested).toEqual(['typeId'])
  })
})

describe('listGarments', () => {
  it('returns only ready garments by default', async () => {
    await seed('r', { status: 'ready', typeId: 'jeans', slot: 'bottom' })
    await seed('v')
    expect(listGarments({}).map(g => g.id)).toEqual(['r'])
  })

  it('filters by colour family on any colour', async () => {
    await seed('navy2', { status: 'ready', typeId: 'jeans', slot: 'bottom' })
    await seed('red', { status: 'ready', typeId: 'jeans', slot: 'bottom', colors: [{ hex: '#d62828', weight: 1 }] })
    expect(listGarments({ family: 'navy' }).map(g => g.id)).toEqual(['navy2'])
  })

  it('gives a garment the starting styles of its category when it has none yet', async () => {
    await seed('g1')
    patchGarment('g1', { typeId: 'sportswear' })
    expect(row('g1').styles).toEqual(['sport', 'streetwear'])
    patchGarment('g1', { styles: ['casual'] })
    patchGarment('g1', { typeId: 'sweatshirts' })
    expect(row('g1').styles).toEqual(['casual']) // chosen by the owner: kept
  })

  it('confirms with the starting styles when the owner picks only the category', async () => {
    await seed('g2')
    patchGarment('g2', { typeId: 'sweatshirts', seasons: ['mild'], confirm: true })
    expect(row('g2')).toMatchObject({ status: 'ready', styles: ['streetwear', 'casual'] })
  })

  it('filters by category', async () => {
    await seed('j', { status: 'ready', typeId: 'jeans', slot: 'bottom' })
    await seed('p', { status: 'ready', typeId: 'trousers', slot: 'bottom' })
    expect(listGarments({ typeId: 'trousers' }).map(g => g.id)).toEqual(['p'])
  })

  it('exposes urls and the type label', async () => {
    await seed('r', { status: 'ready', typeId: 'jeans', slot: 'bottom' })
    expect(listGarments({})[0]).toMatchObject({ cutoutUrl: '/images/r/cutout.webp', typeLabel: 'Jeans' })
  })

  it('lists the review queue oldest first', async () => {
    await seed('b', { createdAt: 2 })
    await seed('a', { createdAt: 1 })
    expect(listGarments({ status: 'review' }).map(g => g.id)).toEqual(['a', 'b'])
  })
})

describe('createGarment', () => {
  it('stores the photo with the extension of its type and queues the cutout', async () => {
    const { id } = await createGarment({ data: Buffer.from('x'), type: 'image/avif' }, noQueue)
    expect(row(id)).toMatchObject({ status: 'processing', originalPath: `${id}/original.avif` })
    expect(existsSync(join(env.dir, 'images', id, 'original.avif'))).toBe(true)
    await enqueue('', noQueue) // jobs run in order: this one ends after the cutout, before the DB closes
  })
  it('refuses a missing file, a file that is not an image and one over 25 MB', async () => {
    await expect(createGarment(undefined)).rejects.toMatchObject({ statusCode: 400 })
    await expect(createGarment({ data: Buffer.from('x'), type: 'text/plain' })).rejects.toMatchObject({ statusCode: 415 })
    await expect(createGarment({ data: Buffer.alloc(25 * 1024 * 1024 + 1), type: 'image/jpeg' })).rejects.toMatchObject({ statusCode: 413 })
    expect(useDb().select().from(garments).all()).toHaveLength(0)
  })
})

describe('garmentQuerySchema', () => {
  it('accepts the filters the app sends and refuses unknown values', () => {
    expect(garmentQuerySchema.parse({ status: 'review', family: 'navy' })).toEqual({ status: 'review', family: 'navy' })
    expect(garmentQuerySchema.safeParse({ slot: 'nowhere' }).success).toBe(false)
  })
})

describe('deleteGarment / retryGarment / counts', () => {
  it('removes the row and its image folder', async () => {
    await seed('g1')
    await deleteGarment('g1')
    expect(useDb().select().from(garments).all()).toHaveLength(0)
    expect(existsSync(join(env.dir, 'images', 'g1'))).toBe(false)
  })

  it('puts an errored garment back in processing', async () => {
    await seed('g1', { status: 'error', error: 'cutoutFailed' })
    const job = retryGarment('g1', noQueue)
    expect(row('g1')).toMatchObject({ status: 'processing', error: null })
    await job
  })

  it('refuses to re-cut a garment that is already in the wardrobe', async () => {
    await seed('g1', { status: 'ready', typeId: 'jeans', slot: 'bottom' })
    expect(httpError(() => retryGarment('g1', noQueue)).statusCode).toBe(409)
    expect(row('g1').status).toBe('ready')
  })

  it('counts processing, review and error', async () => {
    await seed('a', { status: 'processing' })
    await seed('b')
    await seed('c', { status: 'error' })
    await seed('d', { status: 'ready' })
    expect(countGarments()).toEqual({ processing: 1, review: 1, error: 1 })
  })
})

describe('createType', () => {
  it('adds a custom category in the section of its slot and refuses an existing name', () => {
    expect(createType({ slot: 'feet', label: 'Scarpe da trekking' })).toMatchObject({ slot: 'feet', section: 'shoes', gender: 'all', builtin: false })
    expect(httpError(() => createType({ slot: 'bottom', label: 'mocassini' })).statusCode).toBe(409)
  })
  it('lists categories in shop order, custom ones last in their section', () => {
    createType({ slot: 'feet', label: 'Scarpe da trekking' })
    const ids = listTypes().map(t => t.id)
    expect(ids.slice(0, 2)).toEqual(['t-shirts-tops', 'shirts'])
    expect(ids.indexOf('ballet-flats')).toBeLessThan(ids.findIndex(id => !CATALOGUE.some(c => c.id === id)))
    expect(ids.findIndex(id => !CATALOGUE.some(c => c.id === id))).toBeLessThan(ids.indexOf('hats-caps'))
  })
})
