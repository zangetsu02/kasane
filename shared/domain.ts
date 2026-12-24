// Where a garment goes in an outfit. Internal: the owner sees shop categories (CATALOGUE).
// dress = a dress or jumpsuit, standing in for top + bottom together.
export const SLOTS = ['head', 'top', 'layer', 'outerwear', 'bottom', 'dress', 'feet', 'accessories'] as const
export type Slot = typeof SLOTS[number]
export const REQUIRED_SLOTS = ['top', 'bottom', 'feet'] as const satisfies readonly Slot[]
/** Slots from head to feet: how outfits are drawn, listed and built. */
export const BODY_ORDER: Slot[] = ['head', 'outerwear', 'layer', 'top', 'bottom', 'dress', 'feet', 'accessories']
export const SINGLE_SLOTS = SLOTS.filter(s => s !== 'accessories') as Exclude<Slot, 'accessories'>[]

export const STYLES = ['streetwear', 'casual', 'sport', 'minimal', 'elegant'] as const
export type Style = typeof STYLES[number]
export const SEASONS = ['hot', 'mild', 'cold'] as const
export type Season = typeof SEASONS[number]
export const STATUSES = ['processing', 'review', 'ready', 'error'] as const
export type GarmentStatus = typeof STATUSES[number]

export type GarmentColor = { hex: string, weight: number }

export const SLOT_LABELS: Record<Slot, string> = {
  head: 'Testa', top: 'Sopra', layer: 'Secondo strato', outerwear: 'Giacca o cappotto',
  bottom: 'Sotto', dress: 'Vestito o tuta', feet: 'Scarpe', accessories: 'Accessori'
}
export const STYLE_LABELS: Record<Style, string> = { streetwear: 'Streetwear', casual: 'Casual', sport: 'Sport', minimal: 'Minimal', elegant: 'Elegante' }
// Styles that can share an outfit. Sport and Elegante never meet.
export const NEAR_STYLES: Record<Style, Style[]> = {
  streetwear: ['casual', 'sport'], casual: ['streetwear', 'sport', 'minimal'], sport: ['streetwear', 'casual'],
  minimal: ['casual', 'elegant'], elegant: ['minimal']
}
export const nearStyle = (a: Style, b: Style) => a === b || NEAR_STYLES[a].includes(b)
/** Two garments go together when some style of one is the same as, or near, some style of the other. */
export const stylesMeet = (a: Style[], b: Style[]) => a.some(x => b.some(y => nearStyle(x, y)))
/** Italy: June–September hot, December–February cold, the rest in between. */
export function seasonOfMonth(m = new Date().getMonth() + 1): Season {
  if (m >= 6 && m <= 9) return 'hot'
  if (m === 12 || m <= 2) return 'cold'
  return 'mild'
}
export const SEASON_LABELS: Record<Season, string> = { hot: 'Caldo', mild: 'Mezza stagione', cold: 'Freddo' }

// What the eye reads first on a garment: a pattern makes it the outfit's statement piece.
export const PATTERNS = ['solid', 'graphic', 'camo', 'check', 'stripes'] as const
export type Pattern = typeof PATTERNS[number]
export const PATTERN_LABELS: Record<Pattern, string> = { solid: 'Tinta unita', graphic: 'Grafica', camo: 'Camo', check: 'Quadri', stripes: 'Righe' }
// How a bottom falls on the leg.
export const FITS = ['wide', 'straight', 'slim'] as const
export type Fit = typeof FITS[number]
export const FIT_LABELS: Record<Fit, string> = { wide: 'Ampio', straight: 'Dritto', slim: 'Stretto' }

export const SECTIONS = ['clothing', 'shoes', 'accessories'] as const
export type Section = typeof SECTIONS[number]
export const SECTION_LABELS: Record<Section, string> = { clothing: 'Abbigliamento', shoes: 'Scarpe', accessories: 'Accessori' }
export const sectionForSlot = (slot: Slot): Section => slot === 'feet' ? 'shoes' : slot === 'head' || slot === 'accessories' ? 'accessories' : 'clothing'

export const GENDERS = ['all', 'men', 'women'] as const
export type Gender = typeof GENDERS[number]
export const GENDER_SETTINGS = ['men', 'women', 'both'] as const
export type GenderSetting = typeof GENDER_SETTINGS[number]
export const GENDER_SETTING_LABELS: Record<GenderSetting, string> = { men: 'Uomo', women: 'Donna', both: 'Entrambi' }
export const showsGender = (setting: GenderSetting, g: Gender) => g === 'all' || setting === 'both' || g === setting

/** Shop-style categories, in shop order (Zalando/ASOS). The migration seeds them; ids are stable. */
export const CATALOGUE: { id: string, label: string, section: Section, gender: Gender, slot: Slot }[] = [
  { id: 't-shirts-tops', label: 'T-shirt e top', section: 'clothing', gender: 'all', slot: 'top' },
  { id: 'shirts', label: 'Camicie', section: 'clothing', gender: 'all', slot: 'top' },
  { id: 'polos', label: 'Polo', section: 'clothing', gender: 'men', slot: 'top' },
  { id: 'sweatshirts', label: 'Felpe', section: 'clothing', gender: 'all', slot: 'layer' },
  { id: 'sweaters-cardigans', label: 'Maglioni e cardigan', section: 'clothing', gender: 'all', slot: 'layer' },
  { id: 'vests', label: 'Gilet', section: 'clothing', gender: 'all', slot: 'layer' },
  { id: 'blazers', label: 'Blazer', section: 'clothing', gender: 'all', slot: 'outerwear' },
  { id: 'jackets', label: 'Giacche', section: 'clothing', gender: 'all', slot: 'outerwear' },
  { id: 'coats', label: 'Cappotti', section: 'clothing', gender: 'all', slot: 'outerwear' },
  { id: 'trousers', label: 'Pantaloni', section: 'clothing', gender: 'all', slot: 'bottom' },
  { id: 'jeans', label: 'Jeans', section: 'clothing', gender: 'all', slot: 'bottom' },
  { id: 'shorts', label: 'Shorts', section: 'clothing', gender: 'all', slot: 'bottom' },
  { id: 'sportswear', label: 'Tute e sport', section: 'clothing', gender: 'all', slot: 'bottom' },
  { id: 'skirts', label: 'Gonne', section: 'clothing', gender: 'women', slot: 'bottom' },
  { id: 'dresses', label: 'Vestiti', section: 'clothing', gender: 'women', slot: 'dress' },
  { id: 'jumpsuits', label: 'Tute intere', section: 'clothing', gender: 'women', slot: 'dress' },
  { id: 'sneakers', label: 'Sneakers', section: 'shoes', gender: 'all', slot: 'feet' },
  { id: 'boots', label: 'Stivali', section: 'shoes', gender: 'all', slot: 'feet' },
  { id: 'dress-shoes', label: 'Scarpe eleganti', section: 'shoes', gender: 'men', slot: 'feet' },
  { id: 'loafers', label: 'Mocassini', section: 'shoes', gender: 'men', slot: 'feet' },
  { id: 'sandals-slides', label: 'Sandali e ciabatte', section: 'shoes', gender: 'all', slot: 'feet' },
  { id: 'heels', label: 'Scarpe col tacco', section: 'shoes', gender: 'women', slot: 'feet' },
  { id: 'ballet-flats', label: 'Ballerine', section: 'shoes', gender: 'women', slot: 'feet' },
  { id: 'hats-caps', label: 'Cappelli e berretti', section: 'accessories', gender: 'all', slot: 'head' },
  { id: 'bags-backpacks', label: 'Borse e zaini', section: 'accessories', gender: 'all', slot: 'accessories' },
  { id: 'belts', label: 'Cinture', section: 'accessories', gender: 'all', slot: 'accessories' },
  { id: 'glasses', label: 'Occhiali', section: 'accessories', gender: 'all', slot: 'accessories' },
  { id: 'watches-jewellery', label: 'Orologi e gioielli', section: 'accessories', gender: 'all', slot: 'accessories' },
  { id: 'scarves-gloves', label: 'Sciarpe e guanti', section: 'accessories', gender: 'all', slot: 'accessories' }
]

/** Outerwear categories still offered in the heat, over an elegant or minimal outfit: a blazer or a light jacket. */
export const HEAT_OUTERWEAR_TYPE_IDS = ['blazers', 'jackets']

// Starting styles per catalogue category; the owner corrects the exceptions.
const CATEGORY_STYLES: Record<string, Style[]> = {
  't-shirts-tops': ['streetwear', 'casual'], 'sweatshirts': ['streetwear', 'casual'], 'sneakers': ['streetwear', 'casual'], 'hats-caps': ['streetwear', 'casual'],
  'jackets': ['streetwear', 'casual'], 'sportswear': ['sport', 'streetwear'],
  'shirts': ['casual'], 'polos': ['casual'], 'sweaters-cardigans': ['casual'], 'vests': ['casual'], 'trousers': ['casual'], 'jeans': ['casual'],
  'shorts': ['casual'], 'boots': ['casual'], 'sandals-slides': ['casual'],
  'coats': ['casual', 'minimal'], 'skirts': ['casual', 'minimal'], 'dresses': ['casual', 'minimal'], 'jumpsuits': ['casual', 'minimal'], 'ballet-flats': ['casual', 'minimal'],
  'blazers': ['elegant', 'minimal'], 'dress-shoes': ['elegant', 'minimal'], 'loafers': ['elegant', 'minimal'], 'heels': ['elegant', 'minimal'],
  'bags-backpacks': ['casual', 'minimal', 'streetwear'], 'belts': ['casual', 'minimal', 'streetwear'], 'glasses': ['casual', 'minimal', 'streetwear'],
  'watches-jewellery': ['casual', 'minimal', 'streetwear'], 'scarves-gloves': ['casual', 'minimal', 'streetwear']
}
export const defaultStyles = (typeId: string | null | undefined): Style[] => [...(typeId ? CATEGORY_STYLES[typeId] ?? [] : [])]
