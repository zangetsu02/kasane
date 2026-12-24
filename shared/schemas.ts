import { z } from 'zod'
import { COLOR_FAMILIES } from './color'
import { FITS, PATTERNS, STATUSES, STYLES, SEASONS, SLOTS } from './domain'

const color = z.object({ hex: z.string().regex(/^#[0-9a-f]{6}$/i, 'Colore non valido'), weight: z.number().min(0).max(1) })

export const garmentPatchSchema = z.object({
  typeId: z.string().min(1).optional(),
  name: z.string().trim().max(80).nullable().optional(),
  colors: z.array(color).min(1, 'Serve almeno un colore').max(3, 'Massimo 3 colori')
    .refine(cs => Math.abs(cs.reduce((s, c) => s + c.weight, 0) - 1) <= 0.01, 'I pesi dei colori devono sommare a 1')
    .optional(),
  styles: z.array(z.enum(STYLES)).min(1, 'Scegli almeno uno stile').optional(),
  seasons: z.array(z.enum(SEASONS)).min(1, 'Scegli almeno una stagione').optional(),
  pattern: z.enum(PATTERNS).nullable().optional(),
  fit: z.enum(FITS).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  useOriginal: z.boolean().optional(),
  confirm: z.literal(true).optional()
})
export type GarmentPatch = z.infer<typeof garmentPatchSchema>

export const garmentQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  slot: z.enum(SLOTS).optional(),
  typeId: z.string().min(1).optional(),
  family: z.enum(COLOR_FAMILIES).optional(),
  style: z.enum(STYLES).optional(),
  season: z.enum(SEASONS).optional()
})
export type GarmentQuery = z.infer<typeof garmentQuerySchema>

export const garmentTypeSchema = z.object({ slot: z.enum(SLOTS), label: z.string().trim().min(1).max(40) })

export const outfitSchema = z.object({
  name: z.string().trim().max(80).nullable().optional(),
  style: z.enum(STYLES).nullable().optional(),
  season: z.enum(SEASONS).nullable().optional(),
  origin: z.enum(['manual', 'generated']),
  items: z.array(z.object({ slot: z.enum(SLOTS), garmentId: z.string().min(1) })).min(1)
})
export type OutfitInput = z.infer<typeof outfitSchema>

export const generateSchema = z.object({
  style: z.enum(STYLES),
  season: z.enum(SEASONS),
  pinned: z.array(z.string()).optional(),
  exclude: z.array(z.string()).optional(),
  avoid: z.array(z.string()).optional(),
  keep: z.array(z.string()).optional(),
  swapSlot: z.enum(SLOTS).optional(),
  seed: z.number().int().optional()
})
