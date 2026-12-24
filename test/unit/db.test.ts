import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { garments, garmentTypes, outfitItems, outfits, settings } from '../../server/database/schema'
import { CATALOGUE } from '../../shared/domain'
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
  colors: [{ hex: '#112233', weight: 1 }], styles: [], seasons: [], createdAt: Date.now()
})

describe('db', () => {
  it('seeds the shop catalogue in order, each category with its section, gender and outfit slot', () => {
    const rows = db.select().from(garmentTypes).orderBy(garmentTypes.position).all().filter(r => r.builtin)
    expect(rows).toHaveLength(CATALOGUE.length)
    expect(rows.map(r => r.label).slice(0, 3)).toEqual(['T-shirt e top', 'Camicie', 'Polo'])
    expect(rows.find(r => r.id === 'vestiti')).toMatchObject({ section: 'abbigliamento', gender: 'donna', slot: 'intero' })
    expect(rows.find(r => r.id === 'mocassini')).toMatchObject({ section: 'scarpe', gender: 'uomo', slot: 'piedi' })
    expect(rows.find(r => r.id === 'cappelli')).toMatchObject({ section: 'accessori', gender: 'tutti', slot: 'testa' })
  })

  it('moves existing garments to the new categories and keeps custom ones', () => {
    closeDB(db)
    rmSync(join(dir, 'armadio.db'), { force: true })
    db = createDB(join(dir, 'armadio.db'))
    // The database as it was before the catalogue change.
    const old = join(dir, 'old-migrations')
    cpSync(join(process.cwd(), 'server/database/migrations'), old, { recursive: true })
    const journal = JSON.parse(readFileSync(join(old, 'meta/_journal.json'), 'utf8'))
    journal.entries = journal.entries.slice(0, 3)
    writeFileSync(join(old, 'meta/_journal.json'), JSON.stringify(journal))
    migrateDB(db, old)
    db.$client.prepare("INSERT INTO garment_types (id, slot, label, builtin) VALUES ('mio', 'piedi', 'Scarpe da trekking', 0), ('doppio', 'piedi', 'mocassini', 0)").run()
    db.$client.prepare("INSERT INTO garments (id, status, original_path, created_at, type_id, slot) VALUES ('a', 'ready', 'a/o.jpg', 1, 'capospalla-piumino', 'capospalla'), ('b', 'ready', 'b/o.jpg', 1, 'sotto-gonna', 'sotto'), ('c', 'ready', 'c/o.jpg', 1, 'mio', 'piedi'), ('d', 'ready', 'd/o.jpg', 1, 'doppio', 'piedi')").run()

    migrateDB(db)
    const byId = Object.fromEntries(db.select().from(garments).all().map(g => [g.id, g]))
    expect(byId.a).toMatchObject({ typeId: 'giacche', slot: 'capospalla' })
    expect(byId.b).toMatchObject({ typeId: 'gonne', slot: 'sotto' })
    expect(byId.c).toMatchObject({ typeId: 'mio', slot: 'piedi' })
    // A custom category named like a catalogue one merges into it instead of showing twice.
    expect(byId.d).toMatchObject({ typeId: 'mocassini', slot: 'piedi' })
    const types = db.select().from(garmentTypes).all()
    expect(types.find(t => t.id === 'mio')).toMatchObject({ section: 'scarpe', gender: 'tutti' })
    expect(types.some(t => t.id === 'capospalla-piumino')).toBe(false)
    expect(types.some(t => t.id === 'doppio')).toBe(false)
  })

  it('turns the old formality into styles, adding streetwear where the category suggests it', () => {
    closeDB(db)
    rmSync(join(dir, 'armadio.db'), { force: true })
    db = createDB(join(dir, 'armadio.db'))
    const old = join(dir, 'old-migrations')
    cpSync(join(process.cwd(), 'server/database/migrations'), old, { recursive: true })
    const journal = JSON.parse(readFileSync(join(old, 'meta/_journal.json'), 'utf8'))
    journal.entries = journal.entries.slice(0, 4) // up to the shop catalogue
    writeFileSync(join(old, 'meta/_journal.json'), JSON.stringify(journal))
    migrateDB(db, old)
    db.$client.prepare(`INSERT INTO garments (id, status, original_path, created_at, type_id, slot, formality) VALUES
      ('f', 'ready', 'f/o.jpg', 1, 'felpe', 'sopra_strato', '["casual","smart"]'),
      ('b', 'ready', 'b/o.jpg', 1, 'blazer', 'capospalla', '["elegante"]'),
      ('n', 'review', 'n/o.jpg', 1, NULL, NULL, '[]')`).run()
    db.$client.prepare("INSERT INTO outfits (id, origin, created_at, formality, season) VALUES ('o', 'generated', 1, 'smart', 'mezza')").run()

    migrateDB(db)
    const styles = Object.fromEntries(db.select().from(garments).all().map(g => [g.id, [...g.styles].sort()]))
    expect(styles).toEqual({ f: ['casual', 'minimal', 'streetwear'], b: ['elegante'], n: [] })
    expect(db.select().from(outfits).get()?.style).toBe('minimal')
  })

  it('stores settings as json values', () => {
    db.insert(settings).values({ key: 'gender', value: 'donna' }).run()
    expect(db.select().from(settings).get()).toEqual({ key: 'gender', value: 'donna' })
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
