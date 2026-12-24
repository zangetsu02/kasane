import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, normalize, sep } from 'node:path'
import { z } from 'zod'
import { defaultStyles } from '../../shared/domain'
import { garments, garmentTypes } from '../database/schema'
import { readProductPage, type ReadResult } from './browser'
import { dataDir, useDb } from './db'
import { HttpError } from './http'
import { enqueue } from './queue'
import { assertPublicUrl, type Lookup } from './safe-url'
import { guessTypeId, stripBrand, suggestedIndex } from './shop'
import { imagePath, imagesDir } from './storage'

// A preview holds the shop's photos on disk until the owner picks one: "Aggiungi" never
// sends a URL back, so the server only ever imports files it downloaded itself.

export type Preview = { previewId: string, name: string, brand: string | null, images: string[], suggested: number }
type Meta = { url: string, name: string, brand: string | null, files: string[], createdAt: number }

const PREVIEW_TTL_MS = 30 * 60_000
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' }

export const importsDir = () => join(dataDir(), 'imports')

/** Resolves a path inside the imports dir, refusing anything that escapes it. */
export function importPath(rel: string): string {
  const root = importsDir()
  const full = normalize(join(root, rel))
  if (!full.startsWith(root + sep)) throw new Error('Invalid import path')
  return full
}

async function readMeta(previewId: string): Promise<Meta | null> {
  try {
    return JSON.parse(await readFile(importPath(`${previewId}/meta.json`), 'utf8')) as Meta
  } catch {
    return null
  }
}

/** Deletes previews older than 30 minutes, including leftovers without a readable meta. */
export async function pruneImports(): Promise<void> {
  const ids = await readdir(importsDir()).catch(() => [] as string[])
  await Promise.all(ids.map(async (id) => {
    const meta = await readMeta(id)
    // No meta yet can mean another request is still writing it: go by the folder's age then.
    const createdAt = meta?.createdAt ?? (await stat(importPath(id)).catch(() => null))?.mtimeMs ?? 0
    if (Date.now() - createdAt > PREVIEW_TTL_MS) await rm(importPath(id), { recursive: true, force: true })
  }))
}

export async function createPreview(rawUrl: string, read: (u: URL) => Promise<ReadResult> = readProductPage, lookup?: Lookup): Promise<Preview> {
  const url = await assertPublicUrl(rawUrl, lookup)
  await pruneImports()
  const { product, photos } = await read(url)

  const previewId = randomUUID()
  await mkdir(importPath(previewId), { recursive: true })
  const files: string[] = []
  const kept: string[] = [] // shop URLs of the photos that downloaded, aligned with files
  for (const [i, photo] of photos.entries()) {
    if (!photo) continue
    const file = `${files.length}.${EXT[photo.type] ?? 'jpg'}`
    await writeFile(importPath(`${previewId}/${file}`), photo.data)
    files.push(file)
    kept.push(product.images[i]!)
  }
  const name = stripBrand(product.name, product.brand)
  const meta: Meta = { url: url.href, name, brand: product.brand, files, createdAt: Date.now() }
  await writeFile(importPath(`${previewId}/meta.json`), JSON.stringify(meta))
  return { previewId, name, brand: product.brand, images: files.map(f => `/imports/${previewId}/${f}`), suggested: suggestedIndex(kept) }
}

const confirmSchema = z.object({
  previewId: z.string().uuid(),
  image: z.number().int().min(0),
  name: z.string().trim().max(80).nullable().optional()
})

export async function confirmImport(body: unknown): Promise<{ id: string }> {
  const parsed = confirmSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'Dati non validi')
  const { previewId, image, name } = parsed.data
  const meta = await readMeta(previewId)
  if (!meta || Date.now() - meta.createdAt > PREVIEW_TTL_MS) throw new HttpError(410, 'L’anteprima è scaduta: incolla di nuovo il link')
  const file = meta.files[image]
  if (!file) throw new HttpError(404, 'Foto non trovata')

  const types = useDb().select().from(garmentTypes).all()
  const finalName = (name || meta.name).slice(0, 80)
  const typeId = guessTypeId(finalName, types) ?? guessTypeId(meta.name, types)
  const id = randomUUID()
  const originalPath = `${id}/original.${file.split('.').pop()}`
  await mkdir(join(imagesDir(), id), { recursive: true })
  await copyFile(importPath(`${previewId}/${file}`), imagePath(originalPath))
  useDb().insert(garments).values({
    id, status: 'processing', originalPath, createdAt: Date.now(),
    name: finalName, brand: meta.brand, sourceUrl: meta.url, styles: defaultStyles(typeId),
    typeId, slot: typeId ? types.find(t => t.id === typeId)!.slot : null
  }).run()
  await rm(importPath(previewId), { recursive: true, force: true })
  enqueue(id)
  return { id }
}

/** Absolute path of a cached preview photo, or null when it is not a file in the imports dir. */
export async function previewFile(previewId: string, file: string): Promise<string | null> {
  try {
    const full = importPath(`${previewId}/${file}`)
    if (file === 'meta.json' || !(await stat(full)).isFile()) return null
    return full
  } catch {
    return null
  }
}
