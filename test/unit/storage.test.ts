import { describe, expect, it } from 'vitest'
import { safeJoin } from '../../server/utils/storage'

describe('safeJoin', () => {
  it('resolves a path inside the folder', () => expect(safeJoin('/data/images', 'g1/cutout.webp')).toBe('/data/images/g1/cutout.webp'))
  it.each(['../armadio.db', 'g1/../../x', '', '.'])('refuses %j', rel => expect(() => safeJoin('/data/images', rel)).toThrow())
})
