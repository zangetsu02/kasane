import { z } from 'zod'
import { COLOR_FAMILIES, PAIR_KINDS } from '../../shared/color'
import { GENDER_SETTINGS, OUTFIT_RULES } from '../../shared/domain'
import type { Taste } from '../../shared/outfit/score'
import type { Settings } from '../../shared/types'
import { settings } from '../database/schema'
import { useDb } from './db'
import { HttpError } from './http'

// Owner preferences, on the server so phone and PC agree. One row per key.
const schema = z.object({ gender: z.enum(GENDER_SETTINGS), ai: z.boolean(), rulesOff: z.array(z.enum(OUTFIT_RULES)),
  colourPairs: z.array(z.object({ a: z.enum(COLOR_FAMILIES), b: z.enum(COLOR_FAMILIES), kind: z.enum(PAIR_KINDS) })).max(50) }) satisfies z.ZodType<Settings>
const DEFAULTS: Settings = { gender: 'both', ai: false, rulesOff: [], colourPairs: [] }

export function getSettings(): Settings {
  const rows = new Map(useDb().select().from(settings).all().map(r => [r.key, r.value]))
  const read = <K extends keyof Settings>(k: K): Settings[K] => {
    const parsed = schema.shape[k].safeParse(rows.get(k))
    return (parsed.success ? parsed.data : DEFAULTS[k]) as Settings[K]
  }
  return { gender: read('gender'), ai: read('ai'), rulesOff: read('rulesOff'), colourPairs: read('colourPairs') }
}

/** What the outfit generator needs from the settings. */
export function taste(): Taste {
  const { rulesOff, colourPairs } = getSettings()
  return { rulesOff, pairs: colourPairs }
}

/** Saves the keys it is given and keeps the others. */
export function saveSettings(body: unknown): Settings {
  const parsed = schema.partial().safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'invalidSetting')
  const db = useDb()
  for (const [key, value] of Object.entries(parsed.data)) {
    db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run()
  }
  return getSettings()
}
