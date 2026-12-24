export const SLOTS = ['testa', 'sopra_base', 'sopra_strato', 'capospalla', 'sotto', 'piedi', 'accessori'] as const
export type Slot = typeof SLOTS[number]
export const REQUIRED_SLOTS = ['sopra_base', 'sotto', 'piedi'] as const satisfies readonly Slot[]
export const SINGLE_SLOTS = SLOTS.filter(s => s !== 'accessori') as Exclude<Slot, 'accessori'>[]

export const FORMALITIES = ['casual', 'smart', 'elegante'] as const
export type Formality = typeof FORMALITIES[number]
export const SEASONS = ['caldo', 'mezza', 'freddo'] as const
export type Season = typeof SEASONS[number]
export const STATUSES = ['processing', 'review', 'ready', 'error'] as const
export type GarmentStatus = typeof STATUSES[number]

export type GarmentColor = { hex: string, weight: number }

export const SLOT_LABELS: Record<Slot, string> = {
  testa: 'Testa', sopra_base: 'Sopra', sopra_strato: 'Strato', capospalla: 'Capospalla',
  sotto: 'Sotto', piedi: 'Piedi', accessori: 'Accessori'
}
export const FORMALITY_LABELS: Record<Formality, string> = { casual: 'Casual', smart: 'Smart', elegante: 'Elegante' }
export const SEASON_LABELS: Record<Season, string> = { caldo: 'Caldo', mezza: 'Mezza stagione', freddo: 'Freddo' }

export const BUILTIN_TYPES: Record<Slot, string[]> = {
  testa: ['Cappello', 'Berretto', 'Cappellino'],
  sopra_base: ['T-shirt', 'Camicia', 'Polo', 'Canotta'],
  sopra_strato: ['Maglione', 'Felpa', 'Cardigan', 'Gilet'],
  capospalla: ['Giacca', 'Blazer', 'Cappotto', 'Piumino'],
  sotto: ['Pantaloni', 'Jeans', 'Gonna', 'Shorts'],
  piedi: ['Scarpe', 'Sneakers', 'Stivali'],
  accessori: ['Cintura', 'Borsa', 'Orologio', 'Sciarpa', 'Occhiali']
}
export const builtinTypeId = (slot: Slot, label: string) => `${slot}-${label.toLowerCase()}`
