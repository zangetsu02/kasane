import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { GENDER_SETTINGS } from '../../shared/domain'
import type { Settings } from '../../shared/types'
import { settings } from '../database/schema'
import { useDb } from './db'
import { HttpError } from './http'

// Owner preferences, on the server so phone and PC agree.
const schema = z.object({ gender: z.enum(GENDER_SETTINGS) }) satisfies z.ZodType<Settings>
const DEFAULTS: Settings = { gender: 'entrambi' }

export function getSettings(): Settings {
  const row = useDb().select().from(settings).where(eq(settings.key, 'gender')).get()
  const parsed = schema.shape.gender.safeParse(row?.value)
  return { gender: parsed.success ? parsed.data : DEFAULTS.gender }
}

export function saveSettings(body: unknown): Settings {
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new HttpError(422, 'Impostazione non valida')
  useDb().insert(settings).values({ key: 'gender', value: parsed.data.gender })
    .onConflictDoUpdate({ target: settings.key, set: { value: parsed.data.gender } }).run()
  return parsed.data
}
