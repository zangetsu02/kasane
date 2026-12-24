// Product data from a shop page: schema.org JSON-LD first, Open Graph as a fallback.

// gallery: the <img> sources on the page, in order (ASOS lists only one photo in its JSON-LD).
export type PageData = { url: string, title: string, ogTitle: string | null, ogImage: string | null, ldJson: unknown[], gallery: string[] }
export type Product = { name: string, brand: string | null, images: string[] }

const MAX_IMAGES = 8
const MAX_NAME = 80

type Node = Record<string, unknown>
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && !Array.isArray(v)

function* nodes(v: unknown): Generator<Node> {
  if (Array.isArray(v)) for (const x of v) yield* nodes(x)
  else if (isNode(v)) {
    yield v
    if (v['@graph']) yield* nodes(v['@graph'])
  }
}

const isProduct = (n: Node) => [n['@type']].flat().some(t => typeof t === 'string' && t.includes('Product'))

function imageUrls(v: unknown): string[] {
  return [v].flat().flatMap((i) => {
    if (typeof i === 'string') return [i]
    if (isNode(i) && typeof i.url === 'string') return [i.url]
    if (isNode(i) && typeof i.contentUrl === 'string') return [i.contentUrl]
    return []
  })
}

function absolute(urls: string[], base: string): string[] {
  const out: string[] = []
  for (const u of urls) {
    try {
      const abs = new URL(u, base).href
      if (!out.includes(abs)) out.push(abs)
    } catch { /* not a url: skip */ }
  }
  return out.slice(0, MAX_IMAGES)
}

const folder = (u: URL) => u.origin + u.pathname.slice(0, u.pathname.lastIndexOf('/') + 1)
const photoKey = (u: URL) => u.origin + u.pathname

/** Adds gallery photos stored next to a product photo and named with its product code: the same product's other shots. */
function withGallery(images: string[], gallery: string[]): string[] {
  const urls = images.map(i => new URL(i))
  const folders = new Set(urls.map(folder))
  const seen = new Set(urls.map(photoKey))
  // The product's own code (ASOS: 208985714-2) must be in the file name, so a flat CDN folder
  // shared by every product does not let "you may also like" photos in.
  const codes = new Set(urls.flatMap(u => u.pathname.split('/').pop()!.match(/\d{5,}/g) ?? []))
  const out = [...images]
  for (const g of gallery) {
    let u: URL
    try { u = new URL(g) } catch { continue }
    const name = u.pathname.split('/').pop()!
    if (!folders.has(folder(u)) || seen.has(photoKey(u)) || ![...codes].some(c => name.includes(c))) continue
    seen.add(photoKey(u))
    out.push(u.href)
  }
  return out.slice(0, MAX_IMAGES)
}

export function extractProduct(page: PageData): Product | null {
  const product = [...nodes(page.ldJson)].find(isProduct)
  const brandField = product?.brand
  const brand = typeof brandField === 'string' ? brandField : isNode(brandField) && typeof brandField.name === 'string' ? brandField.name : null
  const name = (typeof product?.name === 'string' ? product.name : page.ogTitle)?.trim()
  const images = absolute(product ? imageUrls(product.image) : [], page.url)
  if (!images.length && page.ogImage) images.push(...absolute([page.ogImage], page.url))
  if (!name || !images.length) return null
  return { name, brand: brand?.trim() || null, images: withGallery(images, page.gallery ?? []) }
}

export function stripBrand(name: string, brand: string | null): string {
  let n = name.trim()
  if (brand) {
    const prefix = `${brand.trim()} - `
    if (n.toLowerCase().startsWith(prefix.toLowerCase())) n = n.slice(prefix.length).trim()
  }
  return n.slice(0, MAX_NAME)
}

// Shops expose the photo size as a query parameter; ask for the large one.
// The last flag: add the parameter even when the URL lacks it (ASOS serves a tiny default).
const SIZE_PARAM: [RegExp, string, string, boolean][] = [
  [/(^|\.)zara\.net$/, 'w', '1920', false],
  [/(^|\.)ztat\.net$/, 'imwidth', '1800', false],
  [/(^|\.)asos-media\.com$/, 'wid', '1400', true]
]

export function bestImageUrl(u: string): string {
  try {
    const url = new URL(u)
    const rule = SIZE_PARAM.find(([host]) => host.test(url.hostname))
    if (!rule || (!rule[3] && !url.searchParams.has(rule[1]))) return u
    url.searchParams.set(rule[1], rule[2])
    return url.href
  } catch {
    return u
  }
}

// Zara's "-p" shot and Zalando's packshot show the garment alone, without a model.
const GARMENT_ONLY = [/static\.zara\.net\/.*-p(\/|\.jpg)/, /ztat\.net\/.*[?&]filter=packshot/]

export function suggestedIndex(images: string[]): number {
  const i = images.findIndex(u => GARMENT_ONLY.some(r => r.test(u)))
  return i === -1 ? 0 : i
}

// Words in shop product names → catalogue id (shared/domain.ts), used only when that category exists.
// Category labels are matched too; the longest match wins.
const SYNONYMS: Record<string, string> = {
  't shirt': 't-shirts-tops', 'tshirt': 't-shirts-tops', 'maglietta': 't-shirts-tops', 'tee': 't-shirts-tops', 'top': 't-shirts-tops', 'canotta': 't-shirts-tops', 'blusa': 't-shirts-tops', 'body': 't-shirts-tops',
  'camicia': 'shirts', 'camicetta': 'shirts', 'shirt': 'shirts',
  'felpa': 'sweatshirts', 'hoodie': 'sweatshirts', 'sweatshirt': 'sweatshirts',
  'maglione': 'sweaters-cardigans', 'maglioncino': 'sweaters-cardigans', 'pullover': 'sweaters-cardigans', 'cardigan': 'sweaters-cardigans', 'maglia': 'sweaters-cardigans', 'dolcevita': 'sweaters-cardigans',
  'smanicato': 'vests',
  'giacca': 'jackets', 'giubbotto': 'jackets', 'giubbino': 'jackets', 'bomber': 'jackets', 'piumino': 'jackets', 'jacket': 'jackets', 'overshirt': 'jackets',
  'cappotto': 'coats', 'parka': 'coats', 'trench': 'coats', 'coat': 'coats',
  'pantalone': 'trousers', 'chino': 'trousers', 'chinos': 'trousers', 'cargo': 'trousers', 'trousers': 'trousers',
  'pantaloncini': 'shorts', 'bermuda': 'shorts',
  'tuta': 'sportswear', 'jogger': 'sportswear', 'joggers': 'sportswear', 'sweatpants': 'sportswear', 'leggings': 'sportswear', 'pantaloni sportivi': 'sportswear',
  'gonna': 'skirts', 'minigonna': 'skirts', 'skirt': 'skirts',
  'vestito': 'dresses', 'dress': 'dresses', // not "abito": in men's shop names it is a suit
  'tuta intera': 'jumpsuits', 'salopette': 'jumpsuits', 'jumpsuit': 'jumpsuits',
  'sneaker': 'sneakers', 'scarpe da ginnastica': 'sneakers', 'trainers': 'sneakers',
  'stivale': 'boots', 'stivaletti': 'boots', 'stivaletto': 'boots', 'anfibi': 'boots', 'boot': 'boots', 'boots': 'boots', 'chelsea': 'boots',
  'stringate': 'dress-shoes', 'derby': 'dress-shoes', 'oxford': 'dress-shoes', 'brogue': 'dress-shoes',
  'mocassino': 'loafers', 'loafer': 'loafers', 'loafers': 'loafers',
  'sandalo': 'sandals-slides', 'sandali': 'sandals-slides', 'ciabatte': 'sandals-slides', 'infradito': 'sandals-slides', 'slides': 'sandals-slides',
  'decollete': 'heels', 'tacco': 'heels', 'tacchi': 'heels', 'slingback': 'heels',
  'ballerina': 'ballet-flats', 'mary jane': 'ballet-flats',
  'cappello': 'hats-caps', 'berretto': 'hats-caps', 'cappellino': 'hats-caps', 'cap': 'hats-caps', 'beanie': 'hats-caps', 'cuffia': 'hats-caps', 'bucket hat': 'hats-caps',
  'borsa': 'bags-backpacks', 'zaino': 'bags-backpacks', 'marsupio': 'bags-backpacks', 'tote': 'bags-backpacks', 'pochette': 'bags-backpacks',
  'cintura': 'belts', 'belt': 'belts',
  'occhiali da sole': 'glasses', 'sunglasses': 'glasses',
  'orologio': 'watches-jewellery', 'collana': 'watches-jewellery', 'bracciale': 'watches-jewellery', 'anello': 'watches-jewellery', 'orecchini': 'watches-jewellery',
  'sciarpa': 'scarves-gloves', 'guanti': 'scarves-gloves', 'foulard': 'scarves-gloves', 'scaldacollo': 'scarves-gloves'
}

// Lower case, no accents, words separated by single spaces: how names and synonyms are compared.
const plainText = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

export function guessTypeId(name: string, types: { id: string, label: string }[]): string | null {
  const text = ` ${plainText(name)} `
  const ids = new Set(types.map(t => t.id))
  const candidates: [string, string][] = [
    ...types.map(t => [plainText(t.label), t.id] as [string, string]),
    ...Object.entries(SYNONYMS).filter(([, id]) => ids.has(id)).map(([w, id]) => [plainText(w), id] as [string, string])
  ]
  let best: [string, string] | null = null
  for (const c of candidates) {
    if (c[0] && text.includes(` ${c[0]} `) && (!best || c[0].length > best[0].length)) best = c
  }
  return best?.[1] ?? null
}
