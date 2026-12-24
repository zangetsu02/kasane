import { lookup as dnsLookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { HttpError } from './http'

// The page reader runs a browser on the home server: it must never be steered at the home network.

export type Lookup = (host: string) => Promise<string[]>
const defaultLookup: Lookup = async host => (await dnsLookup(host, { all: true })).map(a => a.address)

const NOT_A_PRODUCT = 'Questo non sembra il link di un prodotto'

const V4_PRIVATE: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16]
]
const v4ToInt = (ip: string) => ip.split('.').reduce((n, o) => (n << 8) + Number(o), 0) >>> 0
const inV4 = (ip: string, [base, bits]: [string, number]) =>
  bits === 0 || (v4ToInt(ip) >>> (32 - bits)) === (v4ToInt(base) >>> (32 - bits))

export function isPrivateAddress(ip: string): boolean {
  const mapped = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isPrivateAddress(mapped[1]!)
  if (isIP(ip) === 4) return V4_PRIVATE.some(r => inV4(ip, r))
  if (isIP(ip) === 6) {
    const v6 = ip.toLowerCase()
    if (v6 === '::1' || v6 === '::') return true
    const first = Number.parseInt(v6.split(':')[0] || '0', 16)
    return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 // fc00::/7 unique-local, fe80::/10 link-local
  }
  return true // not an address at all: treat as unsafe
}

const hostCache = new Map<string, Promise<boolean>>()

async function hostIsPublic(host: string, lookup: Lookup): Promise<boolean> {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase()
  if (!h || h === 'localhost' || h.endsWith('.localhost') || isIP(h)) return false
  try {
    const ips = await lookup(h)
    return ips.length > 0 && ips.every(ip => !isPrivateAddress(ip))
  } catch {
    return false
  }
}

/** Same check as assertPublicUrl, for every request the browser makes; cached per host. */
export function isPublicHost(host: string, lookup: Lookup = defaultLookup, cache: Map<string, Promise<boolean>> | null = lookup === defaultLookup ? hostCache : null): Promise<boolean> {
  if (!cache) return hostIsPublic(host, lookup)
  const hit = cache.get(host)
  if (hit) return hit
  const p = hostIsPublic(host, lookup)
  // Only "public" is remembered: a failed lookup (network blip) is retried next time.
  if (cache.size > 2000) cache.clear()
  cache.set(host, p)
  p.then(ok => { if (!ok) cache.delete(host) })
  return p
}

export async function assertPublicUrl(raw: string, lookup: Lookup = defaultLookup): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new HttpError(400, NOT_A_PRODUCT)
  }
  if (url.protocol !== 'https:' || !(await isPublicHost(url.hostname, lookup))) throw new HttpError(400, NOT_A_PRODUCT)
  return url
}
