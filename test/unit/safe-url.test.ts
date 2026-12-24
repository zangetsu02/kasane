import { describe, expect, it, vi } from 'vitest'
import { assertPublicUrl, isPrivateAddress, isPublicHost } from '../../server/utils/safe-url'

const MSG = 'Questo non sembra il link di un prodotto'
const resolvesTo = (...ips: string[]) => async () => ips

describe('assertPublicUrl', () => {
  it('rejects http, localhost, IP literals and garbage', async () => {
    for (const u of ['http://www.zara.com/x', 'https://localhost/x', 'https://192.168.178.165/x', 'https://[::1]/x', 'non è un link']) {
      await expect(assertPublicUrl(u, resolvesTo('23.45.67.89'))).rejects.toMatchObject({ statusCode: 400, message: MSG })
    }
  })
  it('rejects a public name that resolves to a private address', async () => {
    await expect(assertPublicUrl('https://shop.example.com/x', resolvesTo('10.0.0.5'))).rejects.toMatchObject({ statusCode: 400 })
  })
  it('rejects a name that does not resolve', async () => {
    await expect(assertPublicUrl('https://nope.invalid/x', async () => { throw new Error('ENOTFOUND') })).rejects.toMatchObject({ statusCode: 400 })
  })
  it('accepts a public shop link', async () => {
    expect((await assertPublicUrl('https://www.zara.com/it/it/x-p1.html', resolvesTo('23.45.67.89'))).hostname).toBe('www.zara.com')
  })
})

describe('isPrivateAddress', () => {
  it('knows home, tailscale, loopback and link-local ranges', () => {
    for (const ip of ['100.101.1.2', '::ffff:192.168.1.1', 'fe80::1', '127.0.0.1', '172.20.0.1', '169.254.1.1', '0.0.0.0', 'fd12::1', '::1']) expect(isPrivateAddress(ip), ip).toBe(true)
    for (const ip of ['8.8.8.8', '172.32.0.1', '2a00:1450::1']) expect(isPrivateAddress(ip), ip).toBe(false)
  })
})

describe('isPublicHost', () => {
  it('does not remember a failed lookup, so a network blip does not block a shop until restart', async () => {
    const cache = new Map()
    let up = false
    const lookup = async () => { if (!up) throw new Error('EAI_AGAIN'); return ['23.45.67.89'] }
    expect(await isPublicHost('www.zara.com', lookup, cache)).toBe(false)
    up = true
    expect(await isPublicHost('www.zara.com', lookup, cache)).toBe(true)
  })
  it('checks a public host again after a few minutes, so a name that moves home is caught', async () => {
    vi.useFakeTimers()
    try {
      const cache = new Map()
      let ip = '23.45.67.89'
      const lookup = async () => [ip]
      expect(await isPublicHost('evil.example', lookup, cache)).toBe(true)
      ip = '192.168.178.165'
      expect(await isPublicHost('evil.example', lookup, cache)).toBe(true)
      vi.advanceTimersByTime(6 * 60_000)
      expect(await isPublicHost('evil.example', lookup, cache)).toBe(false)
    } finally { vi.useRealTimers() }
  })
})
