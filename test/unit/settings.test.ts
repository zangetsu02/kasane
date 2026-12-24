import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getSettings, saveSettings } from '../../server/utils/settings'
import { useTempData } from './helpers'

let env: Awaited<ReturnType<typeof useTempData>>
beforeEach(async () => { env = await useTempData() })
afterEach(() => env.cleanup())

describe('settings', () => {
  it('shows both genders until the owner picks one', () => {
    expect(getSettings()).toEqual({ gender: 'entrambi' })
  })
  it('remembers the chosen gender', () => {
    expect(saveSettings({ gender: 'donna' })).toEqual({ gender: 'donna' })
    expect(getSettings()).toEqual({ gender: 'donna' })
    saveSettings({ gender: 'uomo' })
    expect(getSettings()).toEqual({ gender: 'uomo' })
  })
  it('refuses an unknown value with 422', () => {
    expect(() => saveSettings({ gender: 'bambino' })).toThrow(expect.objectContaining({ statusCode: 422 }))
  })
})
