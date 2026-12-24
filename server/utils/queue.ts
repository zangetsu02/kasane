import { asc, eq } from 'drizzle-orm'
import { garments } from '../database/schema'
import { useDb } from './db'
import { extractColors, hasUsableAlpha, normalize, thumbnail } from './image'
import { readImage, removeImage, writeImage } from './storage'

export type QueueDeps = { removeBg: (buf: Buffer) => Promise<Buffer> }

const REMBG_TIMEOUT_MS = 60_000

export async function removeBgHttp(buf: Buffer): Promise<Buffer> {
  const base = process.env.NUXT_REMBG_URL || useRuntimeConfig().rembgUrl
  const body = new FormData()
  body.append('file', new Blob([new Uint8Array(buf)]), 'upload')
  const res = await fetch(`${base}/remove`, { method: 'POST', body, signal: AbortSignal.timeout(REMBG_TIMEOUT_MS) })
  if (res.status === 415) throw new UnsupportedFormat()
  if (!res.ok) throw new Error(`rembg ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

class UnsupportedFormat extends Error {}

const defaultDeps: QueueDeps = { removeBg: removeBgHttp }

/** Runs one garment through cutout + analysis. Never throws: failures end in status 'error'. */
export async function processGarment(id: string, deps: QueueDeps = defaultDeps): Promise<void> {
  const db = useDb()
  const g = db.select().from(garments).where(eq(garments.id, id)).get()
  if (!g || g.status !== 'processing') return
  try {
    const original = await readImage(g.originalPath)
    let source: Buffer
    try {
      // rembg gets the upright ≤1600px version: a 12 MP original would blow its memory limit.
      source = (await hasUsableAlpha(original)) ? original : await removeBgOrFail(deps, await normalize(original))
    } catch (e) {
      if (e instanceof CutoutFailed) throw e
      throw new UnsupportedFormat()
    }
    const cutout = await normalize(source)
    // Versioned names: images are served as immutable, so a re-cut must get a new URL.
    const v = Date.now().toString(36)
    const cutoutPath = await writeImage(id, `cutout-${v}.webp`, cutout)
    const thumbPath = await writeImage(id, `thumb-${v}.webp`, await thumbnail(cutout))
    await Promise.all([g.cutoutPath, g.thumbPath].filter(p => p && p !== cutoutPath && p !== thumbPath).map(p => removeImage(p!)))
    const colors = await extractColors(cutout)
    db.update(garments).set({ status: 'review', cutoutPath, thumbPath, colors, error: null }).where(eq(garments.id, id)).run()
  } catch (e) {
    const error = e instanceof UnsupportedFormat ? 'Formato non supportato' : e instanceof CutoutFailed ? 'Scontorno non riuscito' : 'Elaborazione non riuscita'
    console.error(`[queue] ${id}:`, e)
    db.update(garments).set({ status: 'error', error }).where(eq(garments.id, id)).run()
  }
}

class CutoutFailed extends Error {}
async function removeBgOrFail(deps: QueueDeps, buf: Buffer): Promise<Buffer> {
  try {
    return await deps.removeBg(buf)
  } catch (e) {
    if (e instanceof UnsupportedFormat) throw e
    throw new CutoutFailed(String(e))
  }
}

// One worker, FIFO: jobs chain on a single promise so only one image is in memory at a time.
let chain: Promise<void> = Promise.resolve()
export function enqueue(id: string, deps: QueueDeps = defaultDeps): Promise<void> {
  chain = chain.then(() => processGarment(id, deps))
  return chain
}

export function startQueue(deps: QueueDeps = defaultDeps): Promise<void> {
  const pending = useDb().select({ id: garments.id }).from(garments)
    .where(eq(garments.status, 'processing')).orderBy(asc(garments.createdAt)).all()
  for (const { id } of pending) enqueue(id, deps)
  return chain
}
