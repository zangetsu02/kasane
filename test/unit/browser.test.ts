import { describe, expect, it, vi } from 'vitest'
import { readProductPage, type BrowserDeps } from '../../server/utils/browser'
import type { PageData } from '../../server/utils/shop'

const page: PageData = {
  url: 'https://www.zara.com/it/it/x-p1.html', title: 'X', ogTitle: null, ogImage: null,
  ldJson: [{ '@type': 'Product', name: 'CAMICIA', brand: 'ZARA', image: ['https://static.zara.net/a-a1.jpg', 'https://static.zara.net/a-p.jpg'] }]
}
type Fetched = { type: string, base64: string } | null
const img = (type = 'image/jpeg'): Fetched => ({ type, base64: Buffer.from('jpg').toString('base64') })

function fakeBrowser(o: { data?: PageData, responses?: Fetched[], goto?: () => Promise<unknown> } = {}) {
  const log: string[] = []
  const responses = o.responses ?? [img(), img()]
  const fetched: string[] = []
  const ctx = {
    route: vi.fn(async () => {}),
    newPage: async () => ({
      goto: o.goto ?? (async () => null),
      waitForSelector: async () => null,
      waitForTimeout: async () => {},
      // No argument: read the page. A url argument: fetch one photo from inside the page.
      evaluate: async (_fn: unknown, arg?: string) => {
        if (arg === undefined) return o.data ?? page
        fetched.push(arg)
        return responses.shift() ?? img()
      }
    }),
    close: vi.fn(async () => { log.push('close') })
  }
  const browser = { newContext: vi.fn(async () => { log.push('open'); return ctx }) }
  const deps: BrowserDeps = { connect: async () => browser as any, isPublicHost: async () => true }
  return { ctx, browser, deps, log, fetched }
}
const url = new URL(page.url)

describe('readProductPage', () => {
  it('reads the product and downloads its photos', async () => {
    const { deps } = fakeBrowser()
    const r = await readProductPage(url, deps)
    expect(r.product.name).toBe('CAMICIA')
    expect(r.photos.filter(Boolean)).toHaveLength(2)
  })
  it('drops photos that are not images or that sharp cannot read', async () => {
    const { deps } = fakeBrowser({ responses: [img('text/html'), img('image/jxl')] , data: { ...page, ldJson: [{ '@type': 'Product', name: 'X', image: ['https://a.b/1.jpg', 'https://a.b/2.jpg', 'https://a.b/3.jpg'] }] } })
    const r = await readProductPage(url, deps)
    expect(r.photos.slice(0, 2)).toEqual([null, null])
    expect(r.photos[2]).toEqual({ type: 'image/jpeg', data: Buffer.from('jpg') })
  })
  it('fails with the read message when the page has no product', async () => {
    const { deps } = fakeBrowser({ data: { ...page, ldJson: [] } })
    await expect(readProductPage(url, deps)).rejects.toMatchObject({ statusCode: 422, message: 'Non sono riuscito a leggere la pagina. Puoi caricare le foto a mano.' })
  })
  it('fails with the read message when every photo fails', async () => {
    const { deps } = fakeBrowser({ responses: [img('text/html'), img('text/html')] })
    await expect(readProductPage(url, deps)).rejects.toMatchObject({ statusCode: 422 })
  })
  it('fails with 503 when the browser is down', async () => {
    await expect(readProductPage(url, { connect: async () => { throw new Error('ECONNREFUSED') }, isPublicHost: async () => true }))
      .rejects.toMatchObject({ statusCode: 503, message: 'Import da link non disponibile in questo momento' })
  })
  it('closes the context even on failure', async () => {
    const { deps, ctx } = fakeBrowser({ goto: async () => { throw new Error('net::ERR_TIMED_OUT') } })
    await expect(readProductPage(url, deps)).rejects.toMatchObject({ statusCode: 422 })
    expect(ctx.close).toHaveBeenCalledTimes(1)
  })
  it('serializes concurrent reads', async () => {
    let release!: () => void
    const gate = new Promise<void>(r => (release = r))
    const { deps, log } = fakeBrowser({ goto: () => gate })
    const a = readProductPage(url, deps)
    const b = readProductPage(url, deps)
    await new Promise(r => setTimeout(r, 20))
    expect(log).toEqual(['open'])
    release()
    await Promise.all([a, b])
    expect(log).toEqual(['open', 'close', 'open', 'close'])
  })
  it('blocks requests to private hosts', async () => {
    const { deps, ctx } = fakeBrowser()
    deps.isPublicHost = async h => h !== 'router.lan'
    await readProductPage(url, deps)
    const handler = (ctx.route.mock.calls[0] as unknown as [string, (r: unknown) => Promise<void>])[1]
    const route = (u: string) => ({ request: () => ({ url: () => u }), abort: vi.fn(async () => {}), continue: vi.fn(async () => {}) })
    const bad = route('https://router.lan/x'), good = route('https://static.zara.net/a.jpg'), inline = route('data:image/png;base64,AA')
    await handler(bad); await handler(good); await handler(inline)
    expect(bad.abort).toHaveBeenCalled()
    expect(good.continue).toHaveBeenCalled()
    expect(inline.continue).toHaveBeenCalled()
  })
  it('does not download photos from private hosts', async () => {
    const { deps, fetched } = fakeBrowser({ data: { ...page, ldJson: [{ '@type': 'Product', name: 'X', image: ['https://router.lan/a.jpg', 'https://static.zara.net/b.jpg'] }] } })
    deps.isPublicHost = async h => h !== 'router.lan'
    const r = await readProductPage(url, deps)
    expect(r.photos[0]).toBeNull()
    expect(fetched).toEqual(['https://static.zara.net/b.jpg'])
  })
})
