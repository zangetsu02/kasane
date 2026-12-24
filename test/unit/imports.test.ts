import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { garments } from '../../server/database/schema'
import { useDb } from '../../server/utils/db'
import { confirmImport, createPreview, pruneImports } from '../../server/utils/imports'
import type { ReadResult } from '../../server/utils/browser'
import { solid, useTempData } from './helpers'

vi.mock('../../server/utils/queue', () => ({ enqueue: vi.fn() }))

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

const LINK = 'https://www.zara.com/it/it/camicia-a-quadri-effetto-sovrapposizione-p07200308.html'
const publicDns = async () => ['23.45.67.89']
const jpeg = async () => ({ type: 'image/jpeg', data: await solid(40, 40, [200, 0, 0, 255]).jpeg().toBuffer() })
const reader = (over: Partial<ReadResult['product']> = {}, photos?: ReadResult['photos']) => vi.fn(async (): Promise<ReadResult> => ({
  product: { name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA', images: ['https://static.zara.net/a/x-a1/x-a1.jpg', 'https://static.zara.net/a/x-p/x-p.jpg'], ...over },
  photos: photos ?? [await jpeg(), await jpeg()]
}))
const previewDir = (id: string) => join(env.dir, 'imports', id)
const row = (id: string) => useDb().select().from(garments).where(eq(garments.id, id)).get()!

describe('createPreview', () => {
  it('creates a preview with local photo urls and the suggested photo', async () => {
    const p = await createPreview(LINK, reader(), publicDns)
    expect(p.images).toHaveLength(2)
    for (const u of p.images) expect(u).toMatch(/^\/imports\/[0-9a-f-]+\/\d\.jpg$/)
    expect(p.suggested).toBe(1)
    expect(p).toMatchObject({ name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA' })
  })
  it('leaves out photos that failed to download', async () => {
    const p = await createPreview(LINK, reader({}, [null, await jpeg()]), publicDns)
    expect(p.images).toHaveLength(1)
    expect(p.suggested).toBe(0)
  })
  it('rejects a private link before reading', async () => {
    const read = reader()
    await expect(createPreview('https://shop.example.com/x', read, async () => ['192.168.1.2'])).rejects.toMatchObject({ statusCode: 400 })
    expect(read).not.toHaveBeenCalled()
  })
})

describe('pruneImports', () => {
  it('keeps a preview that another request is still writing', async () => {
    const { mkdirSync } = await import('node:fs')
    mkdirSync(previewDir('11111111-1111-4111-8111-111111111111'), { recursive: true })
    await pruneImports()
    expect(existsSync(previewDir('11111111-1111-4111-8111-111111111111'))).toBe(true)
  })
})

describe('confirmImport', () => {
  it('imports the chosen photo as a processing garment with name, brand, type and source', async () => {
    const p = await createPreview(LINK, reader(), publicDns)
    const { id } = await confirmImport({ previewId: p.previewId, image: 1 })
    expect(row(id)).toMatchObject({ status: 'processing', name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA', sourceUrl: LINK, typeId: 'camicie', slot: 'sopra_base' })
    expect(row(id).styles).toEqual(['casual']) // starting styles of Camicie
    expect(existsSync(join(env.dir, 'images', row(id).originalPath))).toBe(true)
    expect(existsSync(previewDir(p.previewId))).toBe(false)
  })
  it('uses the edited name and drops the brand prefix from shop names', async () => {
    const p = await createPreview(LINK, reader({ name: 'JJ Rebel - Camicia elegante blu chiaro', brand: 'JJ Rebel' }), publicDns)
    expect(p.name).toBe('Camicia elegante blu chiaro')
    const { id } = await confirmImport({ previewId: p.previewId, image: 0, name: 'Camicia azzurra' })
    expect(row(id).name).toBe('Camicia azzurra')
  })
  it('caps a long shop name at 80 characters', async () => {
    const p = await createPreview(LINK, reader({ name: 'Camicia '.repeat(15) }), publicDns)
    const { id } = await confirmImport({ previewId: p.previewId, image: 0 })
    expect(row(id).name!.length).toBeLessThanOrEqual(80)
  })
  it('refuses an expired preview with 410', async () => {
    const p = await createPreview(LINK, reader(), publicDns)
    const metaFile = join(previewDir(p.previewId), 'meta.json')
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'))
    writeFileSync(metaFile, JSON.stringify({ ...meta, createdAt: Date.now() - 31 * 60_000 }))
    await expect(confirmImport({ previewId: p.previewId, image: 0 })).rejects.toMatchObject({ statusCode: 410 })
  })
  it('refuses an unknown preview with 410 and a bad index with 404', async () => {
    await expect(confirmImport({ previewId: '00000000-0000-4000-8000-000000000000', image: 0 })).rejects.toMatchObject({ statusCode: 410 })
    const p = await createPreview(LINK, reader(), publicDns)
    await expect(confirmImport({ previewId: p.previewId, image: 5 })).rejects.toMatchObject({ statusCode: 404 })
  })
  it('rejects a malformed body with 422', async () => {
    await expect(confirmImport({ previewId: '../../etc', image: 0 })).rejects.toMatchObject({ statusCode: 422 })
  })
})
