// Where a garment goes in an outfit. Internal: the owner sees shop categories (CATALOGUE).
// intero = dress or jumpsuit, standing in for sopra_base + sotto together.
export const SLOTS = ['testa', 'sopra_base', 'sopra_strato', 'capospalla', 'sotto', 'intero', 'piedi', 'accessori'] as const
export type Slot = typeof SLOTS[number]
export const REQUIRED_SLOTS = ['sopra_base', 'sotto', 'piedi'] as const satisfies readonly Slot[]
/** Slots from head to feet: how outfits are drawn, listed and built. */
export const BODY_ORDER: Slot[] = ['testa', 'capospalla', 'sopra_strato', 'sopra_base', 'sotto', 'intero', 'piedi', 'accessori']
export const SINGLE_SLOTS = SLOTS.filter(s => s !== 'accessori') as Exclude<Slot, 'accessori'>[]

export const STYLES = ['streetwear', 'casual', 'sport', 'minimal', 'elegante'] as const
export type Style = typeof STYLES[number]
export const SEASONS = ['caldo', 'mezza', 'freddo'] as const
export type Season = typeof SEASONS[number]
export const STATUSES = ['processing', 'review', 'ready', 'error'] as const
export type GarmentStatus = typeof STATUSES[number]

export type GarmentColor = { hex: string, weight: number }

export const SLOT_LABELS: Record<Slot, string> = {
  testa: 'Testa', sopra_base: 'Sopra', sopra_strato: 'Secondo strato', capospalla: 'Giacca o cappotto',
  sotto: 'Sotto', intero: 'Vestito o tuta', piedi: 'Scarpe', accessori: 'Accessori'
}
export const STYLE_LABELS: Record<Style, string> = { streetwear: 'Streetwear', casual: 'Casual', sport: 'Sport', minimal: 'Minimal', elegante: 'Elegante' }
// Styles that can share an outfit. Sport and Elegante never meet.
export const NEAR_STYLES: Record<Style, Style[]> = {
  streetwear: ['casual', 'sport'], casual: ['streetwear', 'sport', 'minimal'], sport: ['streetwear', 'casual'],
  minimal: ['casual', 'elegante'], elegante: ['minimal']
}
export const nearStyle = (a: Style, b: Style) => a === b || NEAR_STYLES[a].includes(b)
/** Two garments go together when some style of one is the same as, or near, some style of the other. */
export const stylesMeet = (a: Style[], b: Style[]) => a.some(x => b.some(y => nearStyle(x, y)))
export const SEASON_LABELS: Record<Season, string> = { caldo: 'Caldo', mezza: 'Mezza stagione', freddo: 'Freddo' }

export const SECTIONS = ['abbigliamento', 'scarpe', 'accessori'] as const
export type Section = typeof SECTIONS[number]
export const SECTION_LABELS: Record<Section, string> = { abbigliamento: 'Abbigliamento', scarpe: 'Scarpe', accessori: 'Accessori' }
export const sectionForSlot = (slot: Slot): Section => slot === 'piedi' ? 'scarpe' : slot === 'testa' || slot === 'accessori' ? 'accessori' : 'abbigliamento'

export const GENDERS = ['tutti', 'uomo', 'donna'] as const
export type Gender = typeof GENDERS[number]
export const GENDER_SETTINGS = ['uomo', 'donna', 'entrambi'] as const
export type GenderSetting = typeof GENDER_SETTINGS[number]
export const GENDER_SETTING_LABELS: Record<GenderSetting, string> = { uomo: 'Uomo', donna: 'Donna', entrambi: 'Entrambi' }
export const showsGender = (setting: GenderSetting, g: Gender) => g === 'tutti' || setting === 'entrambi' || g === setting

/** Shop-style categories, in shop order (Zalando/ASOS). The migration seeds them; ids are stable. */
export const CATALOGUE: { id: string, label: string, section: Section, gender: Gender, slot: Slot }[] = [
  { id: 't-shirt-top', label: 'T-shirt e top', section: 'abbigliamento', gender: 'tutti', slot: 'sopra_base' },
  { id: 'camicie', label: 'Camicie', section: 'abbigliamento', gender: 'tutti', slot: 'sopra_base' },
  { id: 'polo', label: 'Polo', section: 'abbigliamento', gender: 'uomo', slot: 'sopra_base' },
  { id: 'felpe', label: 'Felpe', section: 'abbigliamento', gender: 'tutti', slot: 'sopra_strato' },
  { id: 'maglioni-cardigan', label: 'Maglioni e cardigan', section: 'abbigliamento', gender: 'tutti', slot: 'sopra_strato' },
  { id: 'gilet', label: 'Gilet', section: 'abbigliamento', gender: 'tutti', slot: 'sopra_strato' },
  { id: 'blazer', label: 'Blazer', section: 'abbigliamento', gender: 'tutti', slot: 'capospalla' },
  { id: 'giacche', label: 'Giacche', section: 'abbigliamento', gender: 'tutti', slot: 'capospalla' },
  { id: 'cappotti', label: 'Cappotti', section: 'abbigliamento', gender: 'tutti', slot: 'capospalla' },
  { id: 'pantaloni', label: 'Pantaloni', section: 'abbigliamento', gender: 'tutti', slot: 'sotto' },
  { id: 'jeans', label: 'Jeans', section: 'abbigliamento', gender: 'tutti', slot: 'sotto' },
  { id: 'shorts', label: 'Shorts', section: 'abbigliamento', gender: 'tutti', slot: 'sotto' },
  { id: 'tute-sport', label: 'Tute e sport', section: 'abbigliamento', gender: 'tutti', slot: 'sotto' },
  { id: 'gonne', label: 'Gonne', section: 'abbigliamento', gender: 'donna', slot: 'sotto' },
  { id: 'vestiti', label: 'Vestiti', section: 'abbigliamento', gender: 'donna', slot: 'intero' },
  { id: 'tute-intere', label: 'Tute intere', section: 'abbigliamento', gender: 'donna', slot: 'intero' },
  { id: 'sneakers', label: 'Sneakers', section: 'scarpe', gender: 'tutti', slot: 'piedi' },
  { id: 'stivali', label: 'Stivali', section: 'scarpe', gender: 'tutti', slot: 'piedi' },
  { id: 'scarpe-eleganti', label: 'Scarpe eleganti', section: 'scarpe', gender: 'uomo', slot: 'piedi' },
  { id: 'mocassini', label: 'Mocassini', section: 'scarpe', gender: 'uomo', slot: 'piedi' },
  { id: 'sandali-ciabatte', label: 'Sandali e ciabatte', section: 'scarpe', gender: 'tutti', slot: 'piedi' },
  { id: 'scarpe-tacco', label: 'Scarpe col tacco', section: 'scarpe', gender: 'donna', slot: 'piedi' },
  { id: 'ballerine', label: 'Ballerine', section: 'scarpe', gender: 'donna', slot: 'piedi' },
  { id: 'cappelli', label: 'Cappelli e berretti', section: 'accessori', gender: 'tutti', slot: 'testa' },
  { id: 'borse-zaini', label: 'Borse e zaini', section: 'accessori', gender: 'tutti', slot: 'accessori' },
  { id: 'cinture', label: 'Cinture', section: 'accessori', gender: 'tutti', slot: 'accessori' },
  { id: 'occhiali', label: 'Occhiali', section: 'accessori', gender: 'tutti', slot: 'accessori' },
  { id: 'orologi-gioielli', label: 'Orologi e gioielli', section: 'accessori', gender: 'tutti', slot: 'accessori' },
  { id: 'sciarpe-guanti', label: 'Sciarpe e guanti', section: 'accessori', gender: 'tutti', slot: 'accessori' }
]

/** Old builtin type id → catalogue id (migration 0003). */
export const OLD_TYPE_MAP: Record<string, string> = {
  'testa-cappello': 'cappelli', 'testa-berretto': 'cappelli', 'testa-cappellino': 'cappelli',
  'sopra_base-t-shirt': 't-shirt-top', 'sopra_base-canotta': 't-shirt-top', 'sopra_base-camicia': 'camicie', 'sopra_base-polo': 'polo',
  'sopra_strato-maglione': 'maglioni-cardigan', 'sopra_strato-cardigan': 'maglioni-cardigan', 'sopra_strato-felpa': 'felpe', 'sopra_strato-gilet': 'gilet',
  'capospalla-giacca': 'giacche', 'capospalla-piumino': 'giacche', 'capospalla-blazer': 'blazer', 'capospalla-cappotto': 'cappotti',
  'sotto-pantaloni': 'pantaloni', 'sotto-jeans': 'jeans', 'sotto-gonna': 'gonne', 'sotto-shorts': 'shorts',
  'piedi-scarpe': 'scarpe-eleganti', 'piedi-sneakers': 'sneakers', 'piedi-stivali': 'stivali',
  'accessori-cintura': 'cinture', 'accessori-borsa': 'borse-zaini', 'accessori-orologio': 'orologi-gioielli',
  'accessori-sciarpa': 'sciarpe-guanti', 'accessori-occhiali': 'occhiali'
}

/** Outerwear categories still offered in the heat, over an elegant or minimal outfit: a blazer or a light jacket. */
export const HEAT_OUTERWEAR_TYPE_IDS = ['blazer', 'giacche']

// Starting styles per catalogue category; the owner corrects the exceptions.
const CATEGORY_STYLES: Record<string, Style[]> = {
  't-shirt-top': ['streetwear', 'casual'], 'felpe': ['streetwear', 'casual'], 'sneakers': ['streetwear', 'casual'], 'cappelli': ['streetwear', 'casual'],
  'giacche': ['streetwear', 'casual'], 'tute-sport': ['sport', 'streetwear'],
  'camicie': ['casual'], 'polo': ['casual'], 'maglioni-cardigan': ['casual'], 'gilet': ['casual'], 'pantaloni': ['casual'], 'jeans': ['casual'],
  'shorts': ['casual'], 'stivali': ['casual'], 'sandali-ciabatte': ['casual'],
  'cappotti': ['casual', 'minimal'], 'gonne': ['casual', 'minimal'], 'vestiti': ['casual', 'minimal'], 'tute-intere': ['casual', 'minimal'], 'ballerine': ['casual', 'minimal'],
  'blazer': ['elegante', 'minimal'], 'scarpe-eleganti': ['elegante', 'minimal'], 'mocassini': ['elegante', 'minimal'], 'scarpe-tacco': ['elegante', 'minimal'],
  'borse-zaini': ['casual', 'minimal', 'streetwear'], 'cinture': ['casual', 'minimal', 'streetwear'], 'occhiali': ['casual', 'minimal', 'streetwear'],
  'orologi-gioielli': ['casual', 'minimal', 'streetwear'], 'sciarpe-guanti': ['casual', 'minimal', 'streetwear']
}
export const defaultStyles = (typeId: string | null | undefined): Style[] => [...(typeId ? CATEGORY_STYLES[typeId] ?? [] : [])]
