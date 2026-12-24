import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

/** Points NUXT_DATA_DIR at a fresh temp dir with a migrated DB; returns a cleanup. */
export async function useTempData() {
  const dir = mkdtempSync(join(tmpdir(), 'armadio-'))
  process.env.NUXT_DATA_DIR = dir
  const { useDb, migrateDB, releaseDb } = await import('../../server/utils/db')
  releaseDb()
  migrateDB(useDb())
  return { dir, cleanup: () => { releaseDb(); rmSync(dir, { recursive: true, force: true }) } }
}

export const solid = (w: number, h: number, rgba: [number, number, number, number]) =>
  sharp({ create: { width: w, height: h, channels: 4, background: { r: rgba[0], g: rgba[1], b: rgba[2], alpha: rgba[3] / 255 } } })

export const transparentBorderPng = async () => solid(100, 100, [0, 0, 0, 0])
  .composite([{ input: await solid(60, 60, [200, 0, 0, 255]).png().toBuffer(), left: 20, top: 20 }]).png().toBuffer()
