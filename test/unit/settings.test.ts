import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getSettings, saveSettings } from '../../server/utils/settings'
import { useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

describe('settings', () => {
  it('shows both genders and keeps the AI off until the owner picks', () => {
    expect(getSettings()).toEqual({ gender: 'both', ai: false })
  })
  it('remembers the chosen gender', () => {
    expect(saveSettings({ gender: 'women' })).toEqual({ gender: 'women', ai: false })
    expect(getSettings()).toEqual({ gender: 'women', ai: false })
    saveSettings({ gender: 'men' })
    expect(getSettings()).toEqual({ gender: 'men', ai: false })
  })
  it('turns the AI on without touching the gender', () => {
    saveSettings({ gender: 'men' })
    expect(saveSettings({ ai: true })).toEqual({ gender: 'men', ai: true })
  })
  it('refuses an unknown value with 422', () => {
    expect(() => saveSettings({ gender: 'bambino' })).toThrow(expect.objectContaining({ statusCode: 422 }))
    expect(() => saveSettings({ ai: 'yes' })).toThrow(expect.objectContaining({ statusCode: 422 }))
  })
})
