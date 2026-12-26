import { asc, eq } from 'drizzle-orm'
import type { ErrorCode } from '../../shared/errors'
import { garments } from '../database/schema'
import { useDb } from './db'
import { describeImage, fillGaps, markSuggested, type Classifier, type Fillable } from './describe'
import { HttpError } from './http'
import { classifyFashion } from './fashion-model'
import { extractColors, hasUsableAlpha, thumbnail, toWebp, trimTransparent } from './image'
import { getSettings } from './settings'
import { readImage, removeImage, writeImage } from './storage'

/** describe: what the AI adds to a fresh cutout (only empty fields). */
export type QueueDeps = { removeBg: (buf: Buffer) => Promise<Buffer>, describe?: (g: Fillable, cutout: Buffer) => Promise<Partial<Fillable>> }

// The homeserver (i7-7700, two models) takes ~40 s on a photo: 60 s left no room for a big one.
const REMBG_TIMEOUT_MS = 180_000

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

/** The owner's AI switch decides; off, the model is never loaded. */
export async function describeIfOn(g: Fillable, cutout: Buffer): Promise<Partial<Fillable>> {
  return getSettings().ai ? fillGaps(g, await describeImage(cutout, classifyFashion, g.slot)) : {}
}

const defaultDeps: QueueDeps = { removeBg: removeBgHttp, describe: describeIfOn }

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
    const cutout = await trimTransparent(await toWebp(await cutOut(await readImage(g.originalPath), deps)))
    const paths = await saveCutout(g, cutout)
    const colors = await extractColors(cutout)
    // The AI only helps: if it fails, the owner fills the garment in as without it.
    const described = markSuggested(await (deps.describe ?? describeIfOn)(g, cutout).catch((e) => { console.error(`[describe] ${id}:`, e); return {} }), g.suggested)
    db.update(garments).set({ status: 'review', ...paths, colors, ...described, error: null }).where(eq(garments.id, id)).run()
  } catch (e) {
    const error: ErrorCode = e instanceof UnsupportedFormat ? 'unsupportedFormat' : e instanceof CutoutFailed ? 'cutoutFailed' : 'processingFailed'
    console.error(`[queue] ${id}:`, e)
    db.update(garments).set({ status: 'error', error }).where(eq(garments.id, id)).run()
  }
}

// Versioned names: images are served as immutable, so a re-cut must get a new URL. The old files go.
async function saveCutout(g: { id: string, cutoutPath: string | null, thumbPath: string | null }, cutout: Buffer) {
  const v = Date.now().toString(36)
  const cutoutPath = await writeImage(g.id, `cutout-${v}.webp`, cutout)
  const thumbPath = await writeImage(g.id, `thumb-${v}.webp`, await thumbnail(cutout))
  await Promise.all([g.cutoutPath, g.thumbPath].filter(p => p && p !== cutoutPath && p !== thumbPath).map(p => removeImage(p!)))
  return { cutoutPath, thumbPath }
}

/** Cutouts saved before trimming existed get their empty border cut away once. */
// shortcut: reads every cutout at each start, fine for a few hundred garments; keep a "trimmed" flag if it grows.
export async function retrimCutouts(): Promise<void> {
  const db = useDb()
  for (const g of db.select().from(garments).all()) {
    if (!g.cutoutPath || g.status === 'processing') continue
    try {
      const before = await readImage(g.cutoutPath)
      const after = await trimTransparent(before)
      if (after === before) continue
      db.update(garments).set(await saveCutout(g, after)).where(eq(garments.id, g.id)).run()
    } catch (e) {
      console.error(`[retrim] ${g.id}:`, e) // a missing or broken file keeps its old image
    }
  }
}

/** Garments already in the wardrobe get the pattern and fit they are missing. Returns how many changed. */
// How far "describe the wardrobe" has got, for the settings page; null when it is not running.
let wardrobeProgress: { done: number, total: number } | null = null
export const describeProgress = () => wardrobeProgress

/** `looked`: garments it tried; `described`: those it was sure enough about to fill something. */
export async function describeWardrobe(classify: Classifier = classifyFashion): Promise<{ described: number, looked: number }> {
  if (!getSettings().ai) throw new HttpError(409, 'aiOff')
  const db = useDb()
  const todo = db.select().from(garments).all()
    .filter(g => g.cutoutPath && g.status !== 'processing' && g.status !== 'error' && (!g.pattern || (g.slot === 'bottom' && !g.fit)))
  let described = 0
  const progress = wardrobeProgress = { done: 0, total: todo.length }
  try {
    for (const g of todo) {
      try {
        const patch = markSuggested(fillGaps(g, await describeImage(await readImage(g.cutoutPath!), classify, g.slot)), g.suggested)
        if (Object.keys(patch).length) {
          db.update(garments).set(patch).where(eq(garments.id, g.id)).run()
          described++
        }
      } catch (e) {
        console.error(`[describe] ${g.id}:`, e) // a missing image or a model hiccup skips one garment, not the rest
      }
      progress.done++
    }
  } finally {
    wardrobeProgress = null
  }
  return { described, looked: todo.length }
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
