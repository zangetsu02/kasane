import { describe, expect, it } from 'vitest'
import { extensionOf, isReadable, typeOfFile } from '../../server/utils/image-formats'

describe('image formats', () => {
  it.each([
    ['g/original.jpg', 'image/jpeg'], ['g/original.JPEG', 'image/jpeg'], ['g/cutout.webp', 'image/webp'],
    ['g/original.avif', 'image/avif'], ['g/original.gif', 'image/gif'], ['g/original.heic', 'image/heic'],
    ['g/original.heif', 'image/heif'], ['g/original.img', 'application/octet-stream']
  ])('serves %s as %s', (file, type) => expect(typeOfFile(file)).toBe(type))

  it('names a file by its type', () => {
    expect(extensionOf('image/jpeg')).toBe('jpg')
    expect(extensionOf('image/avif')).toBe('avif')
    expect(extensionOf('image/x-unknown')).toBeUndefined()
  })

  it('knows which formats sharp can read', () => {
    expect(isReadable('image/gif')).toBe(true)
    expect(isReadable('image/heic')).toBe(false)
    expect(isReadable('image/jxl')).toBe(false)
  })
})
