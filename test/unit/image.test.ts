import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { differenceCiede2000 } from 'culori'
import { extractColors, hasUsableAlpha, thumbnail, toWebp, trimTransparent } from '../../server/utils/image'

const solid = (w: number, h: number, rgba: [number, number, number, number]) =>
  sharp({ create: { width: w, height: h, channels: 4, background: { r: rgba[0], g: rgba[1], b: rgba[2], alpha: rgba[3] / 255 } } })

// 100x100 transparent canvas with an opaque square in the middle (36% of pixels).
const transparentBorderPng = async () => solid(100, 100, [0, 0, 0, 0])
  .composite([{ input: await solid(60, 60, [200, 0, 0, 255]).png().toBuffer(), left: 20, top: 20 }]).png().toBuffer()

describe('hasUsableAlpha', () => {
  it('is true for a png with a transparent border', async () => {
    expect(await hasUsableAlpha(await transparentBorderPng())).toBe(true)
  })
  it('is false for an opaque jpeg', async () => {
    expect(await hasUsableAlpha(await solid(100, 100, [10, 20, 30, 255]).jpeg().toBuffer())).toBe(false)
  })
  it('is false for a png whose alpha is all opaque', async () => {
    expect(await hasUsableAlpha(await solid(100, 100, [10, 20, 30, 255]).png().toBuffer())).toBe(false)
  })
})

describe('toWebp', () => {
  it('applies exif rotation and caps the long side at 1600', async () => {
    const jpeg = await solid(3000, 2000, [90, 90, 90, 255]).jpeg().withMetadata({ orientation: 6 }).toBuffer()
    const meta = await sharp(await toWebp(jpeg)).metadata()
    expect(meta.format).toBe('webp')
    expect([meta.width, meta.height]).toEqual([1067, 1600])
  })
  it('keeps transparency', async () => {
    const meta = await sharp(await toWebp(await transparentBorderPng())).metadata()
    expect(meta.hasAlpha).toBe(true)
  })
})

describe('thumbnail', () => {
  it('is a webp at most 400px', async () => {
    const meta = await sharp(await thumbnail(await solid(1200, 800, [1, 2, 3, 255]).png().toBuffer())).metadata()
    expect(meta.format).toBe('webp')
    expect(Math.max(meta.width!, meta.height!)).toBe(400)
  })
})

describe('extractColors', () => {
  it('finds the dominant colours of opaque pixels only, with weights', async () => {
    // 100x100: transparent background, 70x50 navy block and 30x50 white block = 70/30 split of opaque pixels.
    const img = await solid(100, 100, [255, 0, 0, 0]).composite([
      { input: await solid(70, 50, [0x1f, 0x2a, 0x44, 255]).png().toBuffer(), left: 0, top: 25 },
      { input: await solid(30, 50, [255, 255, 255, 255]).png().toBuffer(), left: 70, top: 25 }
    ]).png().toBuffer()
    const colors = await extractColors(img)
    expect(colors).toHaveLength(2)
    expect(differenceCiede2000()(colors[0]!.hex, '#1f2a44')).toBeLessThan(5)
    expect(differenceCiede2000()(colors[1]!.hex, '#ffffff')).toBeLessThan(5)
    expect(colors[0]!.weight).toBeCloseTo(0.7, 1)
    expect(colors[1]!.weight).toBeCloseTo(0.3, 1)
    expect(colors[0]!.hex).toMatch(/^#[0-9a-f]{6}$/)
  })
  it('merges near-identical shades of one colour into a single entry', async () => {
    // A red garment with slightly lighter/darker patches, like folds or JPEG noise.
    const img = await solid(100, 100, [170, 30, 40, 255]).composite([
      { input: await solid(50, 100, [160, 26, 36, 255]).png().toBuffer(), left: 0, top: 0 },
      { input: await solid(20, 100, [178, 34, 44, 255]).png().toBuffer(), left: 80, top: 0 }
    ]).png().toBuffer()
    expect(await extractColors(img)).toHaveLength(1)
  })

  it('returns at most 3 colours', async () => {
    const parts = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [0, 0, 0]] as const
    const img = await solid(100, 100, [0, 0, 0, 255]).composite(await Promise.all(parts.map(async (c, i) =>
      ({ input: await solid(20, 100, [...c, 255]).png().toBuffer(), left: i * 20, top: 0 })))).png().toBuffer()
    const colors = await extractColors(img)
    expect(colors.length).toBeLessThanOrEqual(3)
    expect(colors.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1, 5)
  })
})

describe('trimTransparent', () => {
  it('cuts the empty border down to the garment', async () => {
    const meta = await sharp(await trimTransparent(await transparentBorderPng())).metadata()
    expect([meta.width, meta.height]).toEqual([60, 60])
  })
  it('leaves an opaque photo and an empty image as they are', async () => {
    const opaque = await solid(80, 50, [10, 200, 10, 255]).png().toBuffer()
    expect((await sharp(await trimTransparent(opaque)).metadata()).width).toBe(80)
    const empty = await solid(40, 40, [0, 0, 0, 0]).png().toBuffer()
    expect((await sharp(await trimTransparent(empty)).metadata()).width).toBe(40)
  })
})
