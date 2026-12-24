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
    expect(rows.find(r => r.id === 'dresses')).toMatchObject({ section: 'clothing', gender: 'women', slot: 'dress' })
    expect(rows.find(r => r.id === 'loafers')).toMatchObject({ section: 'shoes', gender: 'men', slot: 'feet' })
    expect(rows.find(r => r.id === 'hats-caps')).toMatchObject({ section: 'accessories', gender: 'all', slot: 'head' })
    expect(rows.map(r => r.id)).toEqual(CATALOGUE.map(c => c.id))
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
    expect(byId.a).toMatchObject({ typeId: 'jackets', slot: 'outerwear' })
    expect(byId.b).toMatchObject({ typeId: 'skirts', slot: 'bottom' })
    expect(byId.c).toMatchObject({ typeId: 'mio', slot: 'feet' })
    // A custom category named like a catalogue one merges into it instead of showing twice.
    expect(byId.d).toMatchObject({ typeId: 'loafers', slot: 'feet' })
    const types = db.select().from(garmentTypes).all()
    expect(types.find(t => t.id === 'mio')).toMatchObject({ section: 'shoes', gender: 'all' })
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
    expect(styles).toEqual({ f: ['casual', 'minimal', 'streetwear'], b: ['elegant'], n: [] })
    expect(db.select().from(outfits).get()?.style).toBe('minimal')
  })

  it('turns every stored id into English and keeps custom categories', () => {
    closeDB(db)
    rmSync(join(dir, 'armadio.db'), { force: true })
    db = createDB(join(dir, 'armadio.db'))
    const old = join(dir, 'old-migrations')
    cpSync(join(process.cwd(), 'server/database/migrations'), old, { recursive: true })
    const journal = JSON.parse(readFileSync(join(old, 'meta/_journal.json'), 'utf8'))
    journal.entries = journal.entries.slice(0, 5) // up to styles, ids still in Italian
    writeFileSync(join(old, 'meta/_journal.json'), JSON.stringify(journal))
    migrateDB(db, old)
    const run = (q: string) => db.$client.prepare(q).run()
    run("INSERT INTO garment_types (id, slot, label, builtin, section, gender, position) VALUES ('c0ffee00-0000-4000-8000-000000000000', 'piedi', 'Scarpe da trekking', 0, 'scarpe', 'tutti', 1000)")
    run(`INSERT INTO garments (id, status, original_path, created_at, type_id, slot, formality, seasons) VALUES
      ('coat', 'ready', 'c/o.jpg', 1, 'cappotti', 'capospalla', '["elegante","minimal"]', '["freddo","mezza"]'),
      ('jeans', 'ready', 'j/o.jpg', 1, 'jeans', 'sotto', '["casual"]', '["caldo"]'),
      ('boot', 'ready', 'b/o.jpg', 1, 'c0ffee00-0000-4000-8000-000000000000', 'piedi', '["sport"]', '[]'),
      ('draft', 'review', 'd/o.jpg', 1, NULL, NULL, '[]', '[]')`)
    run("INSERT INTO outfits (id, origin, created_at, formality, season) VALUES ('o', 'generated', 1, 'elegante', 'freddo'), ('m', 'manual', 1, NULL, NULL)")
    run("INSERT INTO outfit_items (outfit_id, garment_id, slot) VALUES ('o', 'coat', 'capospalla'), ('o', 'jeans', 'sotto'), ('o', 'boot', 'piedi')")
    run(`INSERT INTO settings (key, value) VALUES ('gender', '"uomo"')`)

    migrateDB(db)
    const byId = Object.fromEntries(db.select().from(garments).all().map(g => [g.id, g]))
    expect(byId.coat).toMatchObject({ typeId: 'coats', slot: 'outerwear', styles: ['elegant', 'minimal'], seasons: ['cold', 'mild'] })
    expect(byId.jeans).toMatchObject({ typeId: 'jeans', slot: 'bottom', styles: ['casual'], seasons: ['hot'] })
    expect(byId.boot).toMatchObject({ typeId: 'c0ffee00-0000-4000-8000-000000000000', slot: 'feet', styles: ['sport'], seasons: [] })
    expect(byId.draft).toMatchObject({ typeId: null, slot: null, styles: [], seasons: [] })
    const types = db.select().from(garmentTypes).all()
    expect(types.map(t => t.id).sort()).toEqual([...CATALOGUE.map(c => c.id), 'c0ffee00-0000-4000-8000-000000000000'].sort())
    expect(types.find(t => t.builtin === false)).toMatchObject({ slot: 'feet', section: 'shoes', gender: 'all', label: 'Scarpe da trekking' })
    for (const c of CATALOGUE) expect(types.find(t => t.id === c.id)).toMatchObject({ slot: c.slot, section: c.section, gender: c.gender, label: c.label })
    expect(db.select().from(outfits).all().map(o => [o.id, o.style, o.season]).sort()).toEqual([['m', null, null], ['o', 'elegant', 'cold']])
    expect(db.select().from(outfitItems).all().map(i => i.slot).sort()).toEqual(['bottom', 'feet', 'outerwear'])
    expect(db.select().from(settings).get()).toEqual({ key: 'gender', value: 'men' })
  })

  it('stores settings as json values', () => {
    db.insert(settings).values({ key: 'gender', value: 'women' }).run()
    expect(db.select().from(settings).get()).toEqual({ key: 'gender', value: 'women' })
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
    db.insert(outfitItems).values({ outfitId: 'o1', garmentId: 'g1', slot: 'bottom' }).run()
    db.delete(garments).where(eq(garments.id, 'g1')).run()
    expect(db.select().from(outfitItems).all()).toHaveLength(0)
  })
})
