import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { garments, garmentTypes, outfitItems, outfits } from '../../server/database/schema'
import { closeDB, createDB, migrateDB, type Database } from '../../server/utils/db'

let dir: string
let db: Database
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'armadio-db-'))
  db = createDB(join(dir, 'armadio.db'))
  migrateDB(db)
})
afterEach(() => {
  closeDB(db)
  rmSync(dir, { recursive: true, force: true })
})

const garment = (id: string) => ({
  id, status: 'review' as const, originalPath: `${id}/original.jpg`,
  colors: [{ hex: '#112233', weight: 1 }], formality: [], seasons: [], createdAt: Date.now()
})

describe('db', () => {
  it('seeds 27 builtin garment types with stable ids', () => {
    const rows = db.select().from(garmentTypes).all()
    expect(rows.filter(r => r.builtin)).toHaveLength(27)
    expect(rows.find(r => r.id === 'capospalla-blazer')?.slot).toBe('capospalla')
  })

  it('stores brand and source url on a garment', () => {
    db.insert(garments).values({ ...garment('g'), brand: 'ZARA', sourceUrl: 'https://www.zara.com/it/it/x-p1.html' }).run()
    expect(db.select().from(garments).get()).toMatchObject({ brand: 'ZARA', sourceUrl: 'https://www.zara.com/it/it/x-p1.html' })
  })

  it('round-trips json colours', () => {
    db.insert(garments).values(garment('g1')).run()
    expect(db.select().from(garments).where(eq(garments.id, 'g1')).get()?.colors).toEqual([{ hex: '#112233', weight: 1 }])
  })

  it('removes outfit items when a garment is deleted', () => {
    db.insert(garments).values(garment('g1')).run()
    db.insert(outfits).values({ id: 'o1', origin: 'manual', createdAt: Date.now() }).run()
    db.insert(outfitItems).values({ outfitId: 'o1', garmentId: 'g1', slot: 'sotto' }).run()
    db.delete(garments).where(eq(garments.id, 'g1')).run()
    expect(db.select().from(outfitItems).all()).toHaveLength(0)
  })
})
