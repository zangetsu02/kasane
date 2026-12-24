import { randomUUID } from 'node:crypto'
import { desc, eq, inArray } from 'drizzle-orm'
import { HEAT_OUTERWEAR_TYPE_IDS } from '../../shared/domain'
import { generateOutfits, proposalKey } from '../../shared/outfit/generate'
import { validateOutfit } from '../../shared/outfit/validate'
import { generateSchema, outfitSchema, type OutfitInput } from '../../shared/schemas'
import type { GenerateResult, OutfitDTO, OutfitItem } from '../../shared/types'
import { garments, outfitItems, outfits } from '../database/schema'
import { useDb } from './db'
import { toDTO, typeLabels } from './garments'
import { HttpError } from './http'
import { getSettings } from './settings'

type OutfitRow = typeof outfits.$inferSelect

function parseOutfit(body: unknown) {
  const parsed = outfitSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'invalidData', { issues: parsed.error.issues.map(i => i.message) })
  const input = parsed.data
  const v = validateOutfit(input.items)
  if (!v.ok) throw new HttpError(422, 'invalidOutfit', { missing: v.missing, duplicates: v.duplicates })
  const ids = input.items.map(i => i.garmentId)
  const rows = useDb().select().from(garments).where(inArray(garments.id, ids)).all()
  for (const item of input.items) {
    const g = rows.find(r => r.id === item.garmentId)
    if (!g || g.status !== 'ready') throw new HttpError(422, 'garmentUnavailable', { garmentId: item.garmentId })
    if (g.slot !== item.slot) throw new HttpError(422, 'garmentWrongSlot', { garmentId: item.garmentId })
  }
  return input
}

function writeItems(outfitId: string, items: OutfitItem[]) {
  const db = useDb()
  db.delete(outfitItems).where(eq(outfitItems.outfitId, outfitId)).run()
  db.insert(outfitItems).values(items.map(i => ({ ...i, outfitId }))).run()
}

// The outfit's own columns; its garments go to outfit_items.
const outfitValues = (input: OutfitInput) => ({ name: input.name ?? null, style: input.style ?? null, season: input.season ?? null, origin: input.origin })

export function createOutfit(body: unknown): OutfitDTO {
  const input = parseOutfit(body)
  const id = randomUUID()
  useDb().transaction(() => {
    useDb().insert(outfits).values({ id, ...outfitValues(input), createdAt: Date.now() }).run()
    writeItems(id, input.items)
  })
  return getOutfit(id)
}

export function updateOutfit(id: string, body: unknown): OutfitDTO {
  findOrThrow(id)
  const input = parseOutfit(body)
  useDb().transaction(() => {
    useDb().update(outfits).set(outfitValues(input)).where(eq(outfits.id, id)).run()
    writeItems(id, input.items)
  })
  return getOutfit(id)
}

function findOrThrow(id: string): OutfitRow {
  const o = useDb().select().from(outfits).where(eq(outfits.id, id)).get()
  if (!o) throw new HttpError(404, 'outfitNotFound')
  return o
}

function withGarments(rows: OutfitRow[]): OutfitDTO[] {
  if (!rows.length) return []
  const db = useDb()
  const items = db.select().from(outfitItems).where(inArray(outfitItems.outfitId, rows.map(r => r.id))).all()
  const gs = items.length ? db.select().from(garments).where(inArray(garments.id, items.map(i => i.garmentId))).all() : []
  const labels = typeLabels()
  return rows.map((o) => {
    const mine = items.filter(i => i.outfitId === o.id)
    return {
      ...o,
      garments: mine.map(i => toDTO(gs.find(g => g.id === i.garmentId)!, labels)),
      // Garment deletion cascades to items, so a required slot can end up empty.
      incomplete: validateOutfit(mine).missing.length > 0
    }
  })
}

/** Saved outfits, newest first; with `garmentId`, only those that wear that garment. */
export function listOutfits(garmentId?: string): OutfitDTO[] {
  const db = useDb()
  const wearing = garmentId && db.select({ id: outfitItems.outfitId }).from(outfitItems).where(eq(outfitItems.garmentId, garmentId))
  return withGarments(db.select().from(outfits).where(wearing ? inArray(outfits.id, wearing) : undefined).orderBy(desc(outfits.createdAt)).all())
}
export const getOutfit = (id: string) => withGarments([findOrThrow(id)])[0]!

export function deleteOutfit(id: string): void {
  findOrThrow(id)
  useDb().delete(outfits).where(eq(outfits.id, id)).run()
}

export function generate(body: unknown): GenerateResult {
  const parsed = generateSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'occasionRequired')
  const { style, season, ...opts } = parsed.data
  const ready = useDb().select().from(garments).where(eq(garments.status, 'ready')).all()
  const wardrobe = ready.filter(g => g.slot && g.typeId).map(g => ({ ...g, slot: g.slot!, typeId: g.typeId! }))
  const r = generateOutfits(wardrobe, { style, season }, { ...opts, blazerTypeIds: HEAT_OUTERWEAR_TYPE_IDS, rulesOff: getSettings().rulesOff })
  const byId = new Map(ready.map(g => [g.id, g]))
  const labels = typeLabels()
  return {
    missing: r.missing,
    proposals: r.proposals.map(p => ({ score: p.score, key: proposalKey(p.garmentIds), garments: p.garmentIds.map(id => toDTO(byId.get(id)!, labels)) }))
  }
}
