import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { colorFamily, type ColorFamily } from '../../shared/color'
import { defaultStyles, SECTIONS, sectionForSlot, type Style, type GarmentStatus, type Season, type Slot } from '../../shared/domain'
import { garmentPatchSchema, garmentTypeSchema } from '../../shared/schemas'
import { garments, garmentTypes } from '../database/schema'
import { useDb } from './db'
import { HttpError } from './http'
import { enqueue, type QueueDeps } from './queue'
import { removeGarmentImages } from './storage'

type Row = typeof garments.$inferSelect
export type GarmentDTO = Row & { cutoutUrl: string | null, thumbUrl: string | null, originalUrl: string, typeLabel: string | null }

const url = (p: string | null) => p ? `/images/${p}` : null

export function typeLabels(): Map<string, string> {
  return new Map(useDb().select().from(garmentTypes).all().map(t => [t.id, t.label]))
}

export function toDTO(g: Row, labels = typeLabels()): GarmentDTO {
  return { ...g, cutoutUrl: url(g.cutoutPath), thumbUrl: url(g.thumbPath), originalUrl: url(g.originalPath)!, typeLabel: g.typeId ? labels.get(g.typeId) ?? null : null }
}

export type GarmentQuery = { status?: GarmentStatus, slot?: Slot, typeId?: string, family?: ColorFamily, style?: Style, season?: Season }

export function listGarments(q: GarmentQuery): GarmentDTO[] {
  const status = q.status ?? 'ready'
  const where = [
    // The review page shows errors alongside drafts so they can be retried or discarded.
    status === 'review' ? inArray(garments.status, ['processing', 'review', 'error']) : eq(garments.status, status),
    q.slot && eq(garments.slot, q.slot),
    q.typeId && eq(garments.typeId, q.typeId),
    q.style && sql`exists (select 1 from json_each(${garments.styles}) where value = ${q.style})`,
    q.season && sql`exists (select 1 from json_each(${garments.seasons}) where value = ${q.season})`
  ].filter(Boolean)
  const rows = useDb().select().from(garments).where(and(...where as any[]))
    .orderBy(status === 'review' ? asc(garments.createdAt) : desc(garments.createdAt)).all()
  const labels = typeLabels()
  return rows
    .filter(g => !q.family || g.colors.some(c => colorFamily(c.hex) === q.family))
    .map(g => toDTO(g, labels))
}

function findOrThrow(id: string): Row {
  const g = useDb().select().from(garments).where(eq(garments.id, id)).get()
  if (!g) throw new HttpError(404, 'Capo non trovato')
  return g
}

export const getGarment = (id: string) => toDTO(findOrThrow(id))

export function countGarments(): { processing: number, review: number, error: number } {
  const rows = useDb().select({ status: garments.status, n: sql<number>`count(*)` }).from(garments).groupBy(garments.status).all()
  const n = (s: GarmentStatus) => rows.find(r => r.status === s)?.n ?? 0
  return { processing: n('processing'), review: n('review'), error: n('error') }
}

const fieldErrors = (issues: { path: PropertyKey[], message: string }[]) =>
  Object.fromEntries(issues.map(i => [String(i.path[0] ?? '_'), i.message]))

export function patchGarment(id: string, body: unknown): GarmentDTO {
  const g = findOrThrow(id)
  const parsed = garmentPatchSchema.safeParse(body)
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error.issues)
    // Report the missing type too, so an empty form shows every problem at once.
    if ((body as any)?.confirm && !(body as any)?.typeId && !g.typeId) fields.typeId ??= 'Scegli il tipo'
    throw new HttpError(422, 'Dati non validi', { fields })
  }
  const { confirm, ...patch } = parsed.data

  let slot = g.slot
  if (patch.typeId !== undefined) {
    const type = useDb().select().from(garmentTypes).where(eq(garmentTypes.id, patch.typeId)).get()
    if (!type) throw new HttpError(422, 'Dati non validi', { fields: { typeId: 'Tipo sconosciuto' } })
    slot = type.slot
    // A garment that has no styles yet starts from its category's; the owner's own choice is kept.
    if (!patch.styles && !g.styles.length) patch.styles = defaultStyles(type.id)
  }
  const next = { ...g, ...patch }
  const extra: Partial<Row> = {}
  if (confirm) {
    if (g.status !== 'review' && g.status !== 'ready') throw new HttpError(409, 'Il capo non è pronto da confermare')
    const missing: Record<string, string> = {}
    if (!next.typeId) missing.typeId = 'Scegli il tipo'
    if (!next.styles.length) missing.styles = 'Scegli almeno uno stile'
    if (!next.seasons.length) missing.seasons = 'Scegli almeno una stagione'
    if (!next.colors.length) missing.colors = 'Serve almeno un colore'
    if (Object.keys(missing).length) throw new HttpError(422, 'Dati mancanti', { fields: missing })
    Object.assign(extra, { status: 'ready', confirmedAt: g.confirmedAt ?? Date.now() })
  }
  useDb().update(garments).set({ ...patch, slot, ...extra }).where(eq(garments.id, id)).run()
  return getGarment(id)
}

export async function deleteGarment(id: string): Promise<void> {
  findOrThrow(id)
  useDb().delete(garments).where(eq(garments.id, id)).run()
  await removeGarmentImages(id)
}

/** Returns the queued job; callers don't need to wait for it. */
export function retryGarment(id: string, deps?: QueueDeps): Promise<void> {
  // A ready garment would drop out of the wardrobe and its outfits while being re-cut.
  if (!['error', 'review'].includes(findOrThrow(id).status)) throw new HttpError(409, 'Questo capo non si può riscontornare')
  useDb().update(garments).set({ status: 'processing', error: null }).where(eq(garments.id, id)).run()
  return enqueue(id, deps)
}

// Shop order: section, then catalogue position (custom categories sit at 1000, by name).
const SECTION_ORDER = sql`CASE ${garmentTypes.section} ${sql.join(SECTIONS.map((s, i) => sql`WHEN ${s} THEN ${i}`), sql` `)} ELSE ${SECTIONS.length} END`
export const listTypes = () => useDb().select().from(garmentTypes).orderBy(SECTION_ORDER, asc(garmentTypes.position), asc(garmentTypes.label)).all()

export function createType(body: unknown) {
  const parsed = garmentTypeSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'Dati non validi', { fields: fieldErrors(parsed.error.issues) })
  const { slot, label } = parsed.data
  const dup = useDb().select().from(garmentTypes).where(sql`lower(${garmentTypes.label}) = lower(${label})`).get()
  if (dup) throw new HttpError(409, 'Esiste già una categoria con questo nome')
  const row = { id: randomUUID(), slot, label, builtin: false, section: sectionForSlot(slot), gender: 'tutti' as const, position: 1000 }
  useDb().insert(garmentTypes).values(row).run()
  return row
}
