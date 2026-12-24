import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { HttpError } from './http'
import { isPublicHost } from './safe-url'
import { bestImageUrl, extractProduct, type PageData, type Product } from './shop'

// Shops block plain HTTP requests from servers; a real browser (the `browser` container) gets through.

export type Photo = { data: Buffer, type: string }
/** photos[i] belongs to product.images[i]; null when the download failed or was refused. */
export type ReadResult = { product: Product, photos: (Photo | null)[] }
export type BrowserDeps = { connect: () => Promise<Browser>, isPublicHost: (host: string) => Promise<boolean> }

const READ_FAILED = 'Non sono riuscito a leggere la pagina. Puoi caricare le foto a mano.'
const UNAVAILABLE = 'Import da link non disponibile in questo momento'
const TOTAL_TIMEOUT_MS = 45_000
const MAX_PHOTO_BYTES = 25 * 1024 * 1024
// What sharp decodes. Chrome is otherwise sent JPEG XL by some CDNs (ASOS).
const READABLE = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

let shared: Promise<Browser> | null = null
async function connectShared(): Promise<Browser> {
  const current = shared && await shared.catch(() => null)
  if (current?.isConnected()) return current
  const ws = process.env.NUXT_BROWSER_WS || useRuntimeConfig().browserWs
  shared = chromium.connectOverCDP(ws, { timeout: 10_000 })
  shared.catch(() => { shared = null })
  return shared
}

const defaultDeps: BrowserDeps = { connect: connectShared, isPublicHost: host => isPublicHost(host) }

// One page read at a time: the browser container is sized for a single tab.
let chain: Promise<unknown> = Promise.resolve()
export function readProductPage(url: URL, deps: BrowserDeps = defaultDeps): Promise<ReadResult> {
  const run = chain.then(() => read(url, deps))
  chain = run.catch(() => {})
  return run
}

async function read(url: URL, deps: BrowserDeps): Promise<ReadResult> {
  let browser: Browser
  try {
    browser = await deps.connect()
  } catch (e) {
    console.error('[browser] connect failed:', e)
    throw new HttpError(503, UNAVAILABLE)
  }
  const ctx = await browser.newContext({ locale: 'it-IT', userAgent: USER_AGENT, viewport: { width: 1366, height: 900 } })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TOTAL_TIMEOUT_MS) })
    return await Promise.race([visit(ctx, url, deps), timeout])
  } catch (e) {
    if (e instanceof HttpError) throw e
    console.error(`[browser] ${url.href}:`, e)
    throw new HttpError(422, READ_FAILED)
  } finally {
    clearTimeout(timer)
    await ctx.close().catch(() => {})
  }
}

async function visit(ctx: BrowserContext, url: URL, deps: BrowserDeps): Promise<ReadResult> {
  // Every navigation, redirect and subresource is checked, not just the pasted link.
  await ctx.route('**/*', async (route) => {
    const target = new URL(route.request().url())
    const web = target.protocol === 'http:' || target.protocol === 'https:'
    if (web && !(await deps.isPublicHost(target.hostname))) return route.abort()
    return route.continue()
  })
  const page = await ctx.newPage()
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30_000 })
  await page.waitForSelector('script[type="application/ld+json"]', { state: 'attached', timeout: 5_000 }).catch(() => {})
  await page.waitForTimeout(2_000)
  const data = await page.evaluate(readPageData)
  const product = extractProduct(data)
  if (!product) throw new HttpError(422, READ_FAILED)
  const photos = await Promise.all(product.images.map(i => download(page, bestImageUrl(i), deps)))
  if (photos.every(p => !p)) throw new HttpError(422, READ_FAILED)
  return { product, photos }
}

// Runs inside the page.
function readPageData(): PageData {
  const meta = (p: string) => document.querySelector(`meta[property="${p}"]`)?.getAttribute('content') ?? null
  const ldJson = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => {
    try { return [JSON.parse(s.textContent ?? '')] } catch { return [] }
  })
  return { url: location.href, title: document.title, ogTitle: meta('og:title'), ogImage: meta('og:image'), ldJson }
}

// Runs inside the page: a fetch from the shop's own tab carries its cookies and passes CDN bot checks
// that a server-side request does not (ASOS times out), and the Accept header avoids JPEG XL.
async function fetchPhoto(u: string): Promise<{ type: string, base64: string } | null> {
  try {
    const res = await fetch(u, { headers: { accept: 'image/webp,image/jpeg,image/png' } })
    if (!res.ok) return null
    const blob = await res.blob()
    if (blob.size > 25 * 1024 * 1024) return null
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result))
      r.onerror = () => reject(r.error)
      r.readAsDataURL(blob)
    })
    return { type: blob.type, base64: dataUrl.slice(dataUrl.indexOf(',') + 1) }
  } catch {
    return null
  }
}

async function download(page: Page, u: string, deps: BrowserDeps): Promise<Photo | null> {
  try {
    if (!(await deps.isPublicHost(new URL(u).hostname))) return null
    const got = await page.evaluate(fetchPhoto, u)
    const type = got?.type.split(';')[0]!.trim() ?? ''
    if (!got || !READABLE.includes(type)) return null
    const data = Buffer.from(got.base64, 'base64')
    return data.length > MAX_PHOTO_BYTES ? null : { data, type }
  } catch {
    return null
  }
}
