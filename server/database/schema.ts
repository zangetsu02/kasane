import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { Style, Fit, Gender, GarmentColor, GarmentStatus, Pattern, Season, Section, Slot, Suggestable } from '../../shared/domain'

export const garmentTypes = sqliteTable('garment_types', {
  id: text('id').primaryKey(),
  slot: text('slot').$type<Slot>().notNull(),
  label: text('label').notNull(),
  builtin: integer('builtin', { mode: 'boolean' }).notNull().default(false),
  section: text('section').$type<Section>().notNull().default('clothing'),
  gender: text('gender').$type<Gender>().notNull().default('all'),
  position: integer('position').notNull().default(1000)
})

export const garments = sqliteTable('garments', {
  id: text('id').primaryKey(),
  status: text('status').$type<GarmentStatus>().notNull(),
  typeId: text('type_id').references(() => garmentTypes.id),
  slot: text('slot').$type<Slot>(),
  name: text('name'),
  colors: text('colors', { mode: 'json' }).$type<GarmentColor[]>().notNull().default([]),
  // Column kept as 'formality' (it held the old 3-level formality); values are now styles.
  styles: text('formality', { mode: 'json' }).$type<Style[]>().notNull().default([]),
  seasons: text('seasons', { mode: 'json' }).$type<Season[]>().notNull().default([]),
  pattern: text('pattern').$type<Pattern>(),
  fit: text('fit').$type<Fit>(),
  suggested: text('suggested', { mode: 'json' }).$type<Suggestable[]>().notNull().default([]),
  notes: text('notes'),
  brand: text('brand'),
  sourceUrl: text('source_url'),
  originalPath: text('original_path').notNull(),
  cutoutPath: text('cutout_path'),
  thumbPath: text('thumb_path'),
  useOriginal: integer('use_original', { mode: 'boolean' }).notNull().default(false),
  error: text('error'),
  createdAt: integer('created_at').notNull(),
  confirmedAt: integer('confirmed_at')
})

export const outfits = sqliteTable('outfits', {
  id: text('id').primaryKey(),
  name: text('name'),
  style: text('formality').$type<Style>(),
  season: text('season').$type<Season>(),
  origin: text('origin').$type<'manual' | 'generated'>().notNull(),
  createdAt: integer('created_at').notNull()
})

export const outfitItems = sqliteTable('outfit_items', {
  outfitId: text('outfit_id').notNull().references(() => outfits.id, { onDelete: 'cascade' }),
  garmentId: text('garment_id').notNull().references(() => garments.id, { onDelete: 'cascade' }),
  slot: text('slot').$type<Slot>().notNull()
}, t => [primaryKey({ columns: [t.outfitId, t.garmentId] })])

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull()
})
