import { differenceCiede2000 } from 'culori'
import sharp from 'sharp'
import type { GarmentColor } from '../../shared/domain'
import { mulberry32 } from '../../shared/random'

export async function hasUsableAlpha(buf: Buffer): Promise<boolean> {
  const img = sharp(buf)
  if (!(await img.metadata()).hasAlpha) return false
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let transparent = 0
  for (let i = 3; i < data.length; i += info.channels) if (data[i]! < 16) transparent++
  return transparent / (info.width * info.height) >= 0.1
}

/** Upright, at most 1600px, as WebP: the form every stored cutout takes. */
export const toWebp = (buf: Buffer) =>
  sharp(buf).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()

/**
 * The garment edge to edge: a cutout's empty border cut away, so garments drawn together on an outfit
 * keep their real proportions. Opaque or empty images come back as they are.
 */
export async function trimTransparent(buf: Buffer): Promise<Buffer> {
  const img = sharp(buf)
  const meta = await img.metadata()
  if (!meta.hasAlpha) return buf
  const { data, info } = await img.extractChannel('alpha').raw().toBuffer({ resolveWithObject: true })
  let top = info.height, bottom = -1, left = info.width, right = -1
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[y * info.width + x]! < 16) continue // a faint halo is not garment
    if (y < top) top = y
    if (y > bottom) bottom = y
    if (x < left) left = x
    if (x > right) right = x
  }
  if (bottom < 0 || (top === 0 && left === 0 && bottom === info.height - 1 && right === info.width - 1)) return buf
  return sharp(buf).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).webp({ quality: 85 }).toBuffer()
}

export const thumbnail = (buf: Buffer) =>
  sharp(buf).rotate().resize(400, 400, { fit: 'inside' }).webp({ quality: 80 }).toBuffer()

type Rgb = [number, number, number]
const dist2 = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
const hex = (c: Rgb) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')

// k-means++ seeding then Lloyd iterations; stops seeding early when the image has fewer distinct colours than k.
function kmeans(points: Rgb[], k: number, rand: () => number): { center: Rgb, size: number }[] {
  const centers: Rgb[] = [points[Math.floor(rand() * points.length)]!]
  while (centers.length < k) {
    const d = points.map(p => Math.min(...centers.map(c => dist2(p, c))))
    const total = d.reduce((s, v) => s + v, 0)
    if (total === 0) break
    let r = rand() * total, i = 0
    while ((r -= d[i]!) > 0) i++
    centers.push(points[i]!)
  }
  let assign = new Array<number>(points.length).fill(0)
  for (let iter = 0; iter < 20; iter++) {
    assign = points.map(p => centers.reduce((best, c, j) => dist2(p, c) < dist2(p, centers[best]!) ? j : best, 0))
    centers.forEach((_, j) => {
      const members = points.filter((_, i) => assign[i] === j)
      if (members.length) centers[j] = [0, 1, 2].map(ch => members.reduce((s, m) => s + m[ch]!, 0) / members.length) as Rgb
    })
  }
  return centers.map((center, j) => ({ center, size: assign.filter(a => a === j).length }))
}

const deltaE = differenceCiede2000()
const MERGE_DELTA_E = 10

// k-means splits one fabric into shades (folds, shadows): fold clusters a person would call the same colour.
function mergeSimilar(clusters: { center: Rgb, weight: number }[]) {
  const out: { center: Rgb, weight: number }[] = []
  for (const c of [...clusters].sort((a, b) => b.weight - a.weight)) {
    const twin = out.find(o => deltaE(hex(o.center), hex(c.center)) < MERGE_DELTA_E)
    if (!twin) { out.push({ ...c }); continue }
    const w = twin.weight + c.weight
    twin.center = [0, 1, 2].map(i => (twin.center[i]! * twin.weight + c.center[i]! * c.weight) / w) as Rgb
    twin.weight = w
  }
  return out
}

export async function extractColors(buf: Buffer): Promise<GarmentColor[]> {
  const { data, info } = await sharp(buf).rotate().resize(100, 100, { fit: 'inside' }).ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true })
  const points: Rgb[] = []
  for (let i = 0; i < data.length; i += info.channels) if (data[i + 3]! >= 128) points.push([data[i]!, data[i + 1]!, data[i + 2]!])
  if (!points.length) return []
  const clusters = mergeSimilar(kmeans(points, 4, mulberry32(42))
    .map(c => ({ ...c, weight: c.size / points.length })))
    .filter(c => c.weight >= 0.08)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
  const total = clusters.reduce((s, c) => s + c.weight, 0)
  return clusters.map(c => ({ hex: hex(c.center), weight: c.weight / total }))
}
