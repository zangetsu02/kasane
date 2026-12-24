import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getSettings, saveSettings } from '../../server/utils/settings'
import { useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

describe('settings', () => {
  it('shows both genders and keeps the AI off until the owner picks', () => {
    expect(getSettings()).toEqual({ gender: 'both', ai: false, rulesOff: [] })
  })
  it('remembers the chosen gender', () => {
    expect(saveSettings({ gender: 'women' })).toEqual({ gender: 'women', ai: false, rulesOff: [] })
    expect(getSettings()).toEqual({ gender: 'women', ai: false, rulesOff: [] })
    saveSettings({ gender: 'men' })
    expect(getSettings()).toEqual({ gender: 'men', ai: false, rulesOff: [] })
  })
  it('turns the AI on without touching the gender', () => {
    saveSettings({ gender: 'men' })
    expect(saveSettings({ ai: true, rulesOff: [] })).toEqual({ gender: 'men', ai: true, rulesOff: [] })
  })
  it('remembers the outfit rules the owner turned off', () => {
    expect(saveSettings({ rulesOff: ['nearBlackBrown', 'leatherShoes'] }).rulesOff).toEqual(['nearBlackBrown', 'leatherShoes'])
    expect(getSettings().rulesOff).toEqual(['nearBlackBrown', 'leatherShoes'])
  })
  it('refuses an unknown value with 422', () => {
    expect(() => saveSettings({ rulesOff: ['noSuchRule'] })).toThrow(expect.objectContaining({ statusCode: 422 }))
    expect(() => saveSettings({ gender: 'bambino' })).toThrow(expect.objectContaining({ statusCode: 422 }))
    expect(() => saveSettings({ ai: 'yes' })).toThrow(expect.objectContaining({ statusCode: 422 }))
  })
})
