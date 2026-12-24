import { describe, expect, it } from 'vitest'
import { describeImage, fillGaps, type Classifier } from '../../server/utils/describe'

// A fake model: each group's chosen option (by its index in the prompt list) gets `confidence`, the rest share what is left.
const fakeClassifier = (picks: Record<string, string>, confidence = 0.9): Classifier => async (_image, groups) =>
  Object.fromEntries(Object.entries(groups).map(([group, options]) => {
    const i = Object.keys(options).indexOf(picks[group] ?? '')
    const keys = Object.keys(options)
    return [group, Object.fromEntries(keys.map((k, j) => [k, j === i ? confidence : (1 - confidence) / (keys.length - 1)]))]
  }))

const image = Buffer.from('image')

describe('describeImage', () => {
  it('reads category, pattern and fit when the model is sure', async () => {
    const d = await describeImage(image, fakeClassifier({ category: 'jeans', pattern: 'solid', fit: 'wide' }))
    expect(d).toEqual({ typeId: 'jeans', pattern: 'solid', fit: 'wide' })
  })
  it('leaves out what the model is unsure about', async () => {
    const d = await describeImage(image, fakeClassifier({ category: 'jeans', pattern: 'camo', fit: 'wide' }, 0.5))
    expect(d).toEqual({ typeId: null, pattern: null, fit: null })
  })
  it('gives no fit for a garment that is not a bottom', async () => {
    const d = await describeImage(image, fakeClassifier({ category: 'sweatshirts', pattern: 'graphic', fit: 'wide' }))
    expect(d).toEqual({ typeId: 'sweatshirts', pattern: 'graphic', fit: null })
  })
  it('judges the fit of a bottom the owner already filed, even if the model reads another category', async () => {
    const d = await describeImage(image, fakeClassifier({ category: 'sweatshirts', fit: 'slim', pattern: 'solid' }), 'bottom')
    expect(d.fit).toBe('slim')
  })
})

describe('fillGaps', () => {
  const empty = { typeId: null, slot: null, pattern: null, fit: null }
  it('fills only the empty fields, with the slot of the suggested category', () => {
    expect(fillGaps(empty, { typeId: 'jeans', pattern: 'solid', fit: 'wide' })).toEqual({ typeId: 'jeans', slot: 'bottom', pattern: 'solid', fit: 'wide' })
  })
  it('never overwrites what the owner or the shop already set', () => {
    const filled = { typeId: 'trousers', slot: 'bottom' as const, pattern: 'check' as const, fit: 'straight' as const }
    expect(fillGaps(filled, { typeId: 'jeans', pattern: 'solid', fit: 'wide' })).toEqual({})
  })
  it('drops a fit when the garment turns out not to be a bottom', () => {
    expect(fillGaps({ ...empty, typeId: 'jackets', slot: 'outerwear' }, { typeId: null, pattern: null, fit: 'wide' })).toEqual({})
  })
})
