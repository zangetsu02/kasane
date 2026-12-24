import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import Sqlite from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from '../database/schema'

export type Database = BetterSQLite3Database<typeof schema> & { $client: Sqlite.Database }

// Dev/tests run from the repo; a built app has them copied next to index.mjs (nuxt.config hook).
const migrationsCandidates = () => [
  join(process.cwd(), 'server/database/migrations'),
  join(dirname(process.argv[1] ?? ''), 'migrations')
]

export function createDB(file: string): Database {
  mkdirSync(dirname(file), { recursive: true })
  const client = new Sqlite(file)
  client.pragma('journal_mode = WAL')
  client.pragma('foreign_keys = ON')
  return drizzle({ client, schema })
}

export const closeDB = (db: Database) => db.$client.close()

export function migrateDB(db: Database, folder?: string): void {
  const migrationsFolder = folder ?? migrationsCandidates().find(d => existsSync(join(d, 'meta/_journal.json')))
  if (!migrationsFolder) throw new Error(`Migrations not found in: ${migrationsCandidates().join(', ')}`)
  migrate(db, { migrationsFolder })
}

export const dataDir = () => resolve(process.env.NUXT_DATA_DIR || useRuntimeConfig().dataDir)

// On globalThis so a dev reload reuses the connection.
const KEY = Symbol.for('armadio.db')
type G = { [KEY]?: Database }
export function useDb(): Database {
  const g = globalThis as G
  return g[KEY] ??= createDB(join(dataDir(), 'armadio.db'))
}
export function releaseDb(): void {
  const g = globalThis as G
  if (g[KEY]) closeDB(g[KEY])
  g[KEY] = undefined
}
