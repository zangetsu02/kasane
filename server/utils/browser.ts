/// <reference lib="dom" />
// DOM types for readPageData and fetchPhoto, which run inside the shop page.
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { HttpError } from './http'
import { isReadable, MAX_IMAGE_BYTES } from './image-formats'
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
const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

// A fresh connection per read: browserless ends a session after its TIMEOUT, so a long-lived one dies mid-import.
function connect(): Promise<Browser> {
  return chromium.connectOverCDP(useRuntimeConfig().browserWs, { timeout: 10_000 })
}

const defaultDeps: BrowserDeps = { connect, isPublicHost: host => isPublicHost(host) }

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
  let ctx: BrowserContext | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    // route() does not see requests a service worker answers, so none may register.
    ctx = await browser.newContext({ locale: 'it-IT', userAgent: USER_AGENT, viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' })
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TOTAL_TIMEOUT_MS) })
    return await Promise.race([visit(ctx, url, deps), timeout])
  } catch (e) {
    if (e instanceof HttpError) throw e
    console.error(`[browser] ${url.href}:`, e)
    throw new HttpError(422, READ_FAILED)
  } finally {
    clearTimeout(timer)
    await ctx?.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {})
    await ctx?.close().catch(() => {})
    await browser.close().catch(() => {})
  }
}

async function visit(ctx: BrowserContext, url: URL, deps: BrowserDeps): Promise<ReadResult> {
  // Every navigation and subresource is checked, not just the pasted link.
  await ctx.route('**/*', async (route) => {
    const target = new URL(route.request().url())
    const web = target.protocol === 'http:' || target.protocol === 'https:'
    if (web && !(await deps.isPublicHost(target.hostname))) return route.abort()
    return route.continue()
  })
  // route() never sees websockets: same check for them.
  await ctx.routeWebSocket(/.*/, async (ws) => {
    if (await deps.isPublicHost(new URL(ws.url()).hostname)) ws.connectToServer()
    else await ws.close()
  })
  const page = await ctx.newPage()
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30_000 })
  // route() does not see redirect hops (checked on browserless): refuse a page that ended up at home.
  if (!(await deps.isPublicHost(new URL(page.url()).hostname))) throw new HttpError(422, READ_FAILED)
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
  const gallery = [...document.images].map(i => i.currentSrc || i.src).filter(Boolean)
  return { url: location.href, title: document.title, ogTitle: meta('og:title'), ogImage: meta('og:image'), ldJson, gallery }
}

// Runs inside the page: a fetch from the shop's own tab carries its cookies and passes CDN bot checks
// that a server-side request does not (ASOS times out), and the Accept header avoids JPEG XL.
// It cannot import, so the size limit comes in as an argument.
async function fetchPhoto({ u, maxBytes }: { u: string, maxBytes: number }): Promise<{ type: string, base64: string } | null> {
  try {
    const res = await fetch(u, { headers: { accept: 'image/webp,image/jpeg,image/png' } })
    if (!res.ok) return null
    const blob = await res.blob()
    if (blob.size > maxBytes) return null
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
    const got = await page.evaluate(fetchPhoto, { u, maxBytes: MAX_IMAGE_BYTES })
    const type = got?.type.split(';')[0]!.trim() ?? ''
    // Only what sharp decodes: some CDNs (ASOS) otherwise send Chrome JPEG XL.
    if (!got || !isReadable(type)) return null
    const data = Buffer.from(got.base64, 'base64')
    return data.length > MAX_IMAGE_BYTES ? null : { data, type }
  } catch {
    return null
  }
}
