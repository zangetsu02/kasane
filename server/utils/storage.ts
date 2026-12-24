import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, normalize, sep } from 'node:path'
import { dataDir } from './db'

export const imagesDir = () => join(dataDir(), 'images')

/** Resolves `rel` inside `root`, refusing anything that escapes it. */
export function safeJoin(root: string, rel: string): string {
  const full = normalize(join(root, rel))
  if (!full.startsWith(root + sep)) throw new Error(`Path outside ${root}: ${rel}`)
  return full
}

export const imagePath = (rel: string) => safeJoin(imagesDir(), rel)

export async function writeImage(id: string, name: string, buf: Buffer): Promise<string> {
  await mkdir(join(imagesDir(), id), { recursive: true })
  const rel = `${id}/${name}`
  await writeFile(imagePath(rel), buf)
  return rel
}

export const readImage = (rel: string) => readFile(imagePath(rel))
export const removeGarmentImages = (id: string) => rm(imagePath(id), { recursive: true, force: true })
export const removeImage = (rel: string) => rm(imagePath(rel), { force: true })
