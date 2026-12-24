// The one table of image formats: what uploads, imports and the image routes accept and serve.
// `readable`: sharp decodes it (the prebuilt sharp has no HEVC, so iPhone HEIC is stored but fails processing).
const FORMATS = {
  'image/jpeg': { ext: 'jpg', readable: true },
  'image/png': { ext: 'png', readable: true },
  'image/webp': { ext: 'webp', readable: true },
  'image/avif': { ext: 'avif', readable: true },
  'image/gif': { ext: 'gif', readable: true },
  'image/heic': { ext: 'heic', readable: false },
  'image/heif': { ext: 'heif', readable: false }
} as const satisfies Record<string, { ext: string, readable: boolean }>
type ImageType = keyof typeof FORMATS

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024

const isKnown = (type: string): type is ImageType => Object.hasOwn(FORMATS, type)

export const extensionOf = (type: string): string | undefined => isKnown(type) ? FORMATS[type].ext : undefined
export const isReadable = (type: string): boolean => isKnown(type) && FORMATS[type].readable

/** Content type of a stored file, from its extension. */
export function typeOfFile(file: string): string {
  const ext = file.split('.').pop()!.toLowerCase().replace(/^jpeg$/, 'jpg')
  return Object.entries(FORMATS).find(([, f]) => f.ext === ext)?.[0] ?? 'application/octet-stream'
}
