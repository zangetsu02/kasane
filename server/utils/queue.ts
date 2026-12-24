import { asc, eq } from 'drizzle-orm'
import { garments } from '../database/schema'
import { useDb } from './db'
import { extractColors, hasUsableAlpha, thumbnail, toWebp } from './image'
import { readImage, removeImage, writeImage } from './storage'

export type QueueDeps = { removeBg: (buf: Buffer) => Promise<Buffer> }

const REMBG_TIMEOUT_MS = 60_000

/** Neither sharp nor rembg can decode the file. */
class UnsupportedFormat extends Error {}
/** rembg failed (down, timeout, error). */
class CutoutFailed extends Error {}

export async function removeBgHttp(buf: Buffer): Promise<Buffer> {
  const base = useRuntimeConfig().rembgUrl
  const body = new FormData()
  body.append('file', new Blob([new Uint8Array(buf)]), 'upload')
  const res = await fetch(`${base}/remove`, { method: 'POST', body, signal: AbortSignal.timeout(REMBG_TIMEOUT_MS) })
  if (res.status === 415) throw new UnsupportedFormat()
  if (!res.ok) throw new Error(`rembg ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

const defaultDeps: QueueDeps = { removeBg: removeBgHttp }

/** The garment on a transparent background: the original when it already has one, otherwise rembg's cutout. */
async function cutOut(original: Buffer, deps: QueueDeps): Promise<Buffer> {
  let upright: Buffer
  try {
    if (await hasUsableAlpha(original)) return original
    // rembg gets the upright ≤1600px version: a 12 MP original would blow its memory limit.
    upright = await toWebp(original)
  } catch {
    throw new UnsupportedFormat() // sharp cannot decode it
  }
  try {
    return await deps.removeBg(upright)
  } catch (e) {
    throw e instanceof UnsupportedFormat ? e : new CutoutFailed(String(e))
  }
}

/** Runs one garment through cutout + analysis. Never throws: failures end in status 'error'. */
export async function processGarment(id: string, deps: QueueDeps = defaultDeps): Promise<void> {
  const db = useDb()
  const g = db.select().from(garments).where(eq(garments.id, id)).get()
  if (!g || g.status !== 'processing') return
  try {
    const cutout = await toWebp(await cutOut(await readImage(g.originalPath), deps))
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
