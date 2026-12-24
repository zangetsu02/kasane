import { CATALOGUE, FITS, PATTERNS, SUGGESTABLE, type Fit, type Pattern, type Slot, type Suggestable } from '../../shared/domain'

/** Scores each option of each group against an image; each group's scores sum to 1. */
export type Classifier = (image: Buffer, groups: Record<string, Record<string, string>>) => Promise<Record<string, Record<string, number>>>

export type Description = { typeId: string | null, pattern: Pattern | null, fit: Fit | null }

// Prompts in English: the model learnt fashion from English product captions.
const CATEGORY_PROMPTS: Record<string, string> = {
  't-shirts-tops': 'a t-shirt', 'shirts': 'a button-up shirt', 'polos': 'a polo shirt', 'sweatshirts': 'a sweatshirt or hoodie',
  'sweaters-cardigans': 'a knitted sweater or cardigan', 'vests': 'a vest', 'blazers': 'a blazer', 'jackets': 'a jacket', 'coats': 'a long coat',
  'trousers': 'trousers', 'jeans': 'jeans', 'shorts': 'shorts', 'sportswear': 'sport tracksuit', 'skirts': 'a skirt', 'dresses': 'a dress',
  'jumpsuits': 'a jumpsuit', 'sneakers': 'sneakers', 'boots': 'boots', 'dress-shoes': 'leather dress shoes', 'loafers': 'loafers',
  'sandals-slides': 'sandals or slides', 'heels': 'high heels', 'ballet-flats': 'ballet flats', 'hats-caps': 'a hat, cap or beanie',
  'bags-backpacks': 'a bag or backpack', 'belts': 'a belt', 'glasses': 'glasses', 'watches-jewellery': 'a watch or jewellery', 'scarves-gloves': 'a scarf or gloves'
}
const PATTERN_PROMPTS: Record<Pattern, string> = {
  solid: 'a plain solid colour garment', graphic: 'a garment with a large graphic print or logo', camo: 'a camouflage pattern garment',
  check: 'a plaid checked garment', stripes: 'a striped garment'
}
const FIT_PROMPTS: Record<Fit, string> = { wide: 'baggy wide leg trousers', straight: 'straight leg trousers', slim: 'slim skinny trousers' }

export const GROUPS = { category: CATEGORY_PROMPTS, pattern: PATTERN_PROMPTS, fit: FIT_PROMPTS }
/** Every prompt the model is asked about, so its text side can be read once and let go. */
export const ALL_PROMPTS = Object.values(GROUPS).flatMap(g => Object.values(g))

// Below these the model is guessing: the field stays empty for the owner to fill.
// Tried on the owner's wardrobe: a wrong category came at 56-66%, a small chest logo read as "graphic" at 50%.
const SURE = { category: 0.7, pattern: 0.6, fit: 0.6 }

const slotOf = (typeId: string | null) => CATALOGUE.find(t => t.id === typeId)?.slot ?? null

function best<K extends string>(scores: Record<string, number> | undefined, options: readonly K[], sure: number): K | null {
  const [key, p] = Object.entries(scores ?? {}).reduce<[string, number]>((a, b) => b[1] > a[1] ? b : a, ['', 0])
  return p >= sure && options.includes(key as K) ? key as K : null
}

/** What the model sees in a garment photo; `slot` is where the owner already filed it, if anywhere. */
export async function describeImage(image: Buffer, classify: Classifier, slot: Slot | null = null): Promise<Description> {
  const scores = await classify(image, GROUPS)
  const typeId = best(scores.category, Object.keys(CATEGORY_PROMPTS), SURE.category)
  const pattern = best(scores.pattern, PATTERNS, SURE.pattern)
  const bottom = (slot ?? slotOf(typeId)) === 'bottom'
  return { typeId, pattern, fit: bottom ? best(scores.fit, FITS, SURE.fit) : null }
}

export type Fillable = { typeId: string | null, slot: Slot | null, pattern: Pattern | null, fit: Fit | null }

/** The fields the description adds to a garment: only empty ones, never what the owner or the shop set. */
export function fillGaps(g: Fillable, d: Description): Partial<Fillable> {
  const patch: Partial<Fillable> = {}
  if (!g.typeId && d.typeId) Object.assign(patch, { typeId: d.typeId, slot: slotOf(d.typeId) })
  if (!g.pattern && d.pattern) patch.pattern = d.pattern
  if (!g.fit && d.fit && (patch.slot ?? g.slot) === 'bottom') patch.fit = d.fit
  return patch
}

/** `fillGaps`' patch with the AI's fields marked, on top of the marks the garment already had. */
export function markSuggested(patch: Partial<Fillable>, earlier: Suggestable[] = []): Partial<Fillable> & { suggested?: Suggestable[] } {
  const added = SUGGESTABLE.filter(k => patch[k] != null && !earlier.includes(k))
  return added.length ? { ...patch, suggested: [...earlier, ...added] } : patch
}
