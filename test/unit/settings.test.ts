import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getSettings, saveSettings } from '../../server/utils/settings'
import { useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

describe('settings', () => {
  it('shows both genders and keeps the AI off until the owner picks', () => {
    expect(getSettings()).toEqual({ gender: 'both', ai: false, rulesOff: [], colourPairs: [] })
  })
  it('remembers the chosen gender', () => {
    expect(saveSettings({ gender: 'women' })).toEqual({ gender: 'women', ai: false, rulesOff: [], colourPairs: [] })
    expect(getSettings()).toEqual({ gender: 'women', ai: false, rulesOff: [], colourPairs: [] })
    saveSettings({ gender: 'men' })
    expect(getSettings()).toEqual({ gender: 'men', ai: false, rulesOff: [], colourPairs: [] })
  })
  it('turns the AI on without touching the gender', () => {
    saveSettings({ gender: 'men' })
    expect(saveSettings({ ai: true })).toEqual({ gender: 'men', ai: true, rulesOff: [], colourPairs: [] })
  })
  it('remembers the outfit rules the owner turned off', () => {
    expect(saveSettings({ rulesOff: ['nearBlackBrown', 'leatherShoes'] }).rulesOff).toEqual(['nearBlackBrown', 'leatherShoes'])
    expect(getSettings().rulesOff).toEqual(['nearBlackBrown', 'leatherShoes'])
  })
  it('remembers the owner\'s colour pairs', () => {
    const pairs = [{ a: 'brown', b: 'black', kind: 'never' }, { a: 'navy', b: 'black', kind: 'always' }]
    expect(saveSettings({ colourPairs: pairs }).colourPairs).toEqual(pairs)
  })
  it('refuses an unknown value with 422', () => {
    expect(() => saveSettings({ colourPairs: [{ a: 'mauve', b: 'black', kind: 'never' }] })).toThrow(expect.objectContaining({ statusCode: 422 }))
    expect(() => saveSettings({ rulesOff: ['noSuchRule'] })).toThrow(expect.objectContaining({ statusCode: 422 }))
    expect(() => saveSettings({ gender: 'bambino' })).toThrow(expect.objectContaining({ statusCode: 422 }))
    expect(() => saveSettings({ ai: 'yes' })).toThrow(expect.objectContaining({ statusCode: 422 }))
  })
})
