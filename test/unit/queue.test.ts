import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { garments } from '../../server/database/schema'
import { useDb } from '../../server/utils/db'
import { describeProgress, describeWardrobe, processGarment, retrimCutouts, startQueue } from '../../server/utils/queue'
import { saveSettings } from '../../server/utils/settings'
import { writeImage } from '../../server/utils/storage'
import { solid, transparentBorderPng, useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

// Stands in for rembg: like the real service it applies EXIF rotation and returns a PNG.
const fakeRemoveBg = vi.fn((buf: Buffer) => sharp(buf).rotate().ensureAlpha().png().toBuffer())

async function insertGarment(id: string, original: Buffer, ext = 'jpg', createdAt = Date.now()) {
  const originalPath = await writeImage(id, `original.${ext}`, original)
  useDb().insert(garments).values({ id, status: 'processing', originalPath, createdAt }).run()
}
const row = (id: string) => useDb().select().from(garments).where(eq(garments.id, id)).get()!

describe('processGarment', () => {
  beforeEach(() => { fakeRemoveBg.mockClear() })

  it('cuts out an opaque photo and moves it to review', async () => {
    await insertGarment('g1', await solid(200, 300, [180, 30, 40, 255]).jpeg().toBuffer())
    await processGarment('g1', { removeBg: fakeRemoveBg })
    const g = row('g1')
    expect(fakeRemoveBg).toHaveBeenCalledOnce()
    expect(g.status).toBe('review')
    expect(existsSync(join(env.dir, 'images', g.cutoutPath!))).toBe(true)
    expect(existsSync(join(env.dir, 'images', g.thumbPath!))).toBe(true)
    expect(g.colors.length).toBeGreaterThan(0)
  })

  it('skips the cutout for a png that is already transparent', async () => {
    await insertGarment('g1', await transparentBorderPng(), 'png')
    await processGarment('g1', { removeBg: fakeRemoveBg })
    expect(fakeRemoveBg).not.toHaveBeenCalled()
    expect(row('g1').status).toBe('review')
  })

  it('adds what the AI reads in the cutout, when it is on', async () => {
    await insertGarment('g1', await solid(200, 300, [180, 30, 40, 255]).jpeg().toBuffer())
    let seen: Buffer | null = null
    await processGarment('g1', { removeBg: fakeRemoveBg, describe: async (_g, cutout) => { seen = cutout; return { typeId: 'jeans', slot: 'bottom', fit: 'wide' } } })
    expect(row('g1')).toMatchObject({ status: 'review', typeId: 'jeans', slot: 'bottom', fit: 'wide', suggested: ['typeId', 'fit'] })
    expect(seen).not.toBeNull()
  })

  it('still moves to review when the AI fails', async () => {
    await insertGarment('g1', await solid(200, 300, [180, 30, 40, 255]).jpeg().toBuffer())
    await processGarment('g1', { removeBg: fakeRemoveBg, describe: () => Promise.reject(new Error('model download failed')) })
    expect(row('g1')).toMatchObject({ status: 'review', typeId: null, error: null })
  })

  it('marks the garment as error when rembg fails', async () => {
    await insertGarment('g1', await solid(50, 50, [1, 2, 3, 255]).jpeg().toBuffer())
    await processGarment('g1', { removeBg: () => Promise.reject(new Error('timeout')) })
    expect(row('g1')).toMatchObject({ status: 'error', error: 'cutoutFailed' })
  })

  it('marks undecodable files as unsupported format', async () => {
    await insertGarment('g1', Buffer.from('not an image'))
    await expect(processGarment('g1', { removeBg: fakeRemoveBg })).resolves.toBeUndefined()
    expect(row('g1')).toMatchObject({ status: 'error', error: 'unsupportedFormat' })
  })

  it('keeps an exif-rotated portrait upright', async () => {
    const jpeg = await solid(300, 200, [90, 90, 90, 255]).jpeg().withMetadata({ orientation: 6 }).toBuffer()
    await insertGarment('g1', jpeg)
    await processGarment('g1', { removeBg: fakeRemoveBg })
    const meta = await sharp(join(env.dir, 'images', row('g1').cutoutPath!)).metadata()
    expect(meta.height!).toBeGreaterThan(meta.width!)
  })
})

describe('rembg input', () => {
  it('sends a downscaled, upright image instead of the full-size photo', async () => {
    const jpeg = await solid(4000, 3000, [90, 90, 90, 255]).jpeg().withMetadata({ orientation: 6 }).toBuffer()
    await insertGarment('g1', jpeg)
    let sent: sharp.Metadata | undefined
    await processGarment('g1', { removeBg: async (buf) => { sent = await sharp(buf).metadata(); return fakeRemoveBg(buf) } })
    expect(Math.max(sent!.width!, sent!.height!)).toBe(1600)
    expect(sent!.height!).toBeGreaterThan(sent!.width!)
    expect(sent!.orientation ?? 1).toBe(1)
  })
})

describe('reprocessing', () => {
  it('writes a new cutout path and removes the old file, so cached images never go stale', async () => {
    await insertGarment('g1', await solid(50, 50, [1, 2, 3, 255]).jpeg().toBuffer())
    await processGarment('g1', { removeBg: fakeRemoveBg })
    const first = row('g1').cutoutPath!
    useDb().update(garments).set({ status: 'processing' }).where(eq(garments.id, 'g1')).run()
    await new Promise(r => setTimeout(r, 5))
    await processGarment('g1', { removeBg: fakeRemoveBg })
    expect(row('g1').cutoutPath).not.toBe(first)
    expect(existsSync(join(env.dir, 'images', first))).toBe(false)
  })
})

describe('startQueue', () => {
  it('resumes garments left in processing, oldest first', async () => {
    // Widths tell the two originals apart inside removeBg.
    await insertGarment('newer', await solid(60, 50, [1, 2, 3, 255]).jpeg().toBuffer(), 'jpg', 2000)
    await insertGarment('older', await solid(50, 50, [1, 2, 3, 255]).jpeg().toBuffer(), 'jpg', 1000)
    const seen: number[] = []
    await startQueue({ removeBg: async (buf) => { seen.push((await sharp(buf).metadata()).width!); return fakeRemoveBg(buf) } })
    expect(row('older').status).toBe('review')
    expect(row('newer').status).toBe('review')
    expect(row('older').confirmedAt).toBeNull()
    expect(seen).toEqual([50, 60])
  })
})

describe('retrimCutouts', () => {
  it('trims the cutouts saved before trimming existed, under a new name', async () => {
    const cutoutPath = await writeImage('g1', 'cutout-old.webp', await sharp(await transparentBorderPng()).webp().toBuffer())
    const thumbPath = await writeImage('g1', 'thumb-old.webp', await sharp(await transparentBorderPng()).webp().toBuffer())
    useDb().insert(garments).values({ id: 'g1', status: 'ready', originalPath: cutoutPath, cutoutPath, thumbPath, createdAt: 1 }).run()
    await retrimCutouts()
    const g = row('g1')
    expect(g.cutoutPath).not.toBe(cutoutPath)
    expect((await sharp(join(env.dir, 'images', g.cutoutPath!)).metadata()).width).toBe(60)
    expect(existsSync(join(env.dir, 'images', g.thumbPath!))).toBe(true)
    expect(existsSync(join(env.dir, 'images', thumbPath))).toBe(false)
    await retrimCutouts()
    expect(row('g1').cutoutPath).toBe(g.cutoutPath) // already trimmed: left alone
  })
})

describe('describeWardrobe', () => {
  async function insertReady(id: string, over: Partial<typeof garments.$inferInsert> = {}) {
    const cutoutPath = await writeImage(id, 'cutout.webp', await solid(20, 20, [10, 10, 10, 255]).webp().toBuffer())
    useDb().insert(garments).values({ id, status: 'ready', originalPath: cutoutPath, cutoutPath, createdAt: Date.now(), ...over }).run()
  }
  const sure = async () => ({ category: { jeans: 1 }, pattern: { camo: 1 }, fit: { slim: 1 } })

  it('refuses while the AI is off', async () => {
    await expect(describeWardrobe(sure)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('fills pattern and fit on garments missing them, and leaves the rest alone', async () => {
    saveSettings({ ai: true })
    await insertReady('trousers', { typeId: 'trousers', slot: 'bottom' })
    await insertReady('done', { typeId: 'jeans', slot: 'bottom', pattern: 'solid', fit: 'wide' })
    await insertReady('jacket', { typeId: 'jackets', slot: 'outerwear', pattern: 'solid' })
    expect(await describeWardrobe(sure)).toEqual({ described: 1, looked: 1 })
    expect(row('trousers')).toMatchObject({ typeId: 'trousers', pattern: 'camo', fit: 'slim', suggested: ['pattern', 'fit'] })
    expect(row('done')).toMatchObject({ pattern: 'solid', fit: 'wide', suggested: [] })
    expect(row('jacket')).toMatchObject({ pattern: 'solid', fit: null })
  })

  it('counts the garments it has looked at while it runs', async () => {
    saveSettings({ ai: true })
    await insertReady('a', { typeId: 'trousers', slot: 'bottom' })
    await insertReady('b', { typeId: 'jackets', slot: 'outerwear', pattern: 'solid' })
    await insertReady('c', { typeId: 'jackets', slot: 'outerwear' })
    const seen: unknown[] = []
    const watching = async () => { seen.push({ ...describeProgress() }); return sure() }
    await describeWardrobe(watching)
    expect(seen).toEqual([{ done: 0, total: 2 }, { done: 1, total: 2 }])
    expect(describeProgress()).toBeNull()
  })

  it('keeps the earlier marks when it fills one more field', async () => {
    saveSettings({ ai: true })
    await insertReady('jeans', { typeId: 'jeans', slot: 'bottom', pattern: 'solid', suggested: ['typeId', 'pattern'] })
    await describeWardrobe(sure)
    expect(row('jeans').suggested).toEqual(['typeId', 'pattern', 'fit'])
  })
})
