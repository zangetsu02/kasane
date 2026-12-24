import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm'
import { colorFamily } from '../../shared/color'
import { isErrorCode, type ErrorCode } from '../../shared/errors'
import { defaultStyles, SECTIONS, sectionForSlot, type GarmentStatus } from '../../shared/domain'
import { garmentPatchSchema, garmentTypeSchema, type GarmentQuery } from '../../shared/schemas'
import type { GarmentCounts, GarmentDTO, GarmentType } from '../../shared/types'
import { garments, garmentTypes } from '../database/schema'
import { useDb } from './db'
import { HttpError } from './http'
import { extensionOf, MAX_IMAGE_BYTES } from './image-formats'
import { enqueue, type QueueDeps } from './queue'
import { removeGarmentImages, writeImage } from './storage'

type Row = typeof garments.$inferSelect

const url = (p: string | null) => p ? `/images/${p}` : null

export function typeLabels(): Map<string, string> {
  return new Map(useDb().select().from(garmentTypes).all().map(t => [t.id, t.label]))
}

export function toDTO(g: Row, labels = typeLabels()): GarmentDTO {
  return { ...g, cutoutUrl: url(g.cutoutPath), thumbUrl: url(g.thumbPath), originalUrl: url(g.originalPath)!, typeLabel: g.typeId ? labels.get(g.typeId) ?? null : null }
}

export function listGarments(q: GarmentQuery): GarmentDTO[] {
  const status = q.status ?? 'ready'
  const where = [
    // The review page shows errors alongside drafts so they can be retried or discarded.
    status === 'review' ? inArray(garments.status, ['processing', 'review', 'error']) : eq(garments.status, status),
    q.slot && eq(garments.slot, q.slot),
    q.typeId && eq(garments.typeId, q.typeId),
    q.style && sql`exists (select 1 from json_each(${garments.styles}) where value = ${q.style})`,
    q.season && sql`exists (select 1 from json_each(${garments.seasons}) where value = ${q.season})`
  ].filter((c): c is SQL => !!c)
  const rows = useDb().select().from(garments).where(and(...where))
    .orderBy(status === 'review' ? asc(garments.createdAt) : desc(garments.createdAt)).all()
  const labels = typeLabels()
  return rows
    .filter(g => !q.family || g.colors.some(c => colorFamily(c.hex) === q.family))
    .map(g => toDTO(g, labels))
}

function findOrThrow(id: string): Row {
  const g = useDb().select().from(garments).where(eq(garments.id, id)).get()
  if (!g) throw new HttpError(404, 'garmentNotFound')
  return g
}

export const getGarment = (id: string) => toDTO(findOrThrow(id))

export function countGarments(): GarmentCounts {
  const rows = useDb().select({ status: garments.status, n: sql<number>`count(*)` }).from(garments).groupBy(garments.status).all()
  const n = (s: GarmentStatus) => rows.find(r => r.status === s)?.n ?? 0
  return { processing: n('processing'), review: n('review'), error: n('error') }
}

// Our schemas use error codes as messages; zod's own checks (a name too long) fall back to invalidData.
const fieldErrors = (issues: { path: PropertyKey[], message: string }[]): Record<string, ErrorCode> =>
  Object.fromEntries(issues.map(i => [String(i.path[0] ?? '_'), isErrorCode(i.message) ? i.message : 'invalidData']))

export function patchGarment(id: string, body: unknown): GarmentDTO {
  const g = findOrThrow(id)
  const parsed = garmentPatchSchema.safeParse(body)
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error.issues)
    // Report the missing type too, so an empty form shows every problem at once.
    const sent = (body ?? {}) as { confirm?: unknown, typeId?: unknown }
    if (sent.confirm && !sent.typeId && !g.typeId) fields.typeId ??= 'typeRequired'
    throw new HttpError(422, 'invalidData', { fields })
  }
  const { confirm, ...patch } = parsed.data

  let slot = g.slot
  if (patch.typeId !== undefined) {
    const type = useDb().select().from(garmentTypes).where(eq(garmentTypes.id, patch.typeId)).get()
    if (!type) throw new HttpError(422, 'invalidData', { fields: { typeId: 'unknownType' } })
    slot = type.slot
    // A garment that has no styles yet starts from its category's; the owner's own choice is kept.
    if (!patch.styles && !g.styles.length) patch.styles = defaultStyles(type.id)
  }
  const next = { ...g, ...patch }
  // What the owner saves is theirs now: those fields lose the AI's mark.
  const extra: Partial<Row> = { suggested: g.suggested.filter(k => !(k in patch)) }
  if (confirm) {
    if (g.status !== 'review' && g.status !== 'ready') throw new HttpError(409, 'notReadyToConfirm')
    const missing: Record<string, ErrorCode> = {}
    if (!next.typeId) missing.typeId = 'typeRequired'
    if (!next.styles.length) missing.styles = 'styleRequired'
    if (!next.seasons.length) missing.seasons = 'seasonRequired'
    if (!next.colors.length) missing.colors = 'colourRequired'
    if (Object.keys(missing).length) throw new HttpError(422, 'missingData', { fields: missing })
    Object.assign(extra, { status: 'ready', confirmedAt: g.confirmedAt ?? Date.now() })
  }
  useDb().update(garments).set({ ...patch, slot, ...extra }).where(eq(garments.id, id)).run()
  return getGarment(id)
}

/** Stores an uploaded photo as a new garment and queues its cutout. */
export async function createGarment(file: { data: Buffer, type?: string } | undefined, deps?: QueueDeps): Promise<{ id: string }> {
  if (!file) throw new HttpError(400, 'noFile')
  if (!file.type?.startsWith('image/')) throw new HttpError(415, 'unsupportedFormat')
  if (file.data.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'fileTooLarge', { params: { max: MAX_IMAGE_BYTES / 1024 / 1024 } })
  const id = randomUUID()
  const originalPath = await writeImage(id, `original.${extensionOf(file.type) ?? 'img'}`, file.data)
  useDb().insert(garments).values({ id, status: 'processing', originalPath, createdAt: Date.now() }).run()
  void enqueue(id, deps)
  return { id }
}

export async function deleteGarment(id: string): Promise<void> {
  findOrThrow(id)
  useDb().delete(garments).where(eq(garments.id, id)).run()
  await removeGarmentImages(id)
}

/** Returns the queued job; callers don't need to wait for it. */
export function retryGarment(id: string, deps?: QueueDeps): Promise<void> {
  // A ready garment would drop out of the wardrobe and its outfits while being re-cut.
  if (!['error', 'review'].includes(findOrThrow(id).status)) throw new HttpError(409, 'cannotRecut')
  useDb().update(garments).set({ status: 'processing', error: null }).where(eq(garments.id, id)).run()
  return enqueue(id, deps)
}

// Shop order: section, then catalogue position (custom categories sit at 1000, by name).
const SECTION_ORDER = sql`CASE ${garmentTypes.section} ${sql.join(SECTIONS.map((s, i) => sql`WHEN ${s} THEN ${i}`), sql` `)} ELSE ${SECTIONS.length} END`
export const listTypes = (): GarmentType[] => useDb().select().from(garmentTypes).orderBy(SECTION_ORDER, asc(garmentTypes.position), asc(garmentTypes.label)).all()

export function createType(body: unknown): GarmentType {
  const parsed = garmentTypeSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'invalidData', { fields: fieldErrors(parsed.error.issues) })
  const { slot, label } = parsed.data
  const dup = useDb().select().from(garmentTypes).where(sql`lower(${garmentTypes.label}) = lower(${label})`).get()
  if (dup) throw new HttpError(409, 'categoryExists')
  const row = { id: randomUUID(), slot, label, builtin: false, section: sectionForSlot(slot), gender: 'all' as const, position: 1000 }
  useDb().insert(garmentTypes).values(row).run()
  return row
}
