import { oklch } from 'culori'

export type ColorFamily = 'nero' | 'bianco' | 'grigio' | 'beige' | 'marrone' | 'blu_scuro' | 'rosso' | 'arancione'
  | 'giallo' | 'verde' | 'azzurro' | 'blu' | 'viola' | 'rosa'

export const FAMILY_LABELS: Record<ColorFamily, string> = {
  nero: 'Nero', bianco: 'Bianco', grigio: 'Grigio', beige: 'Beige', marrone: 'Marrone', blu_scuro: 'Blu scuro',
  rosso: 'Rosso', arancione: 'Arancione', giallo: 'Giallo', verde: 'Verde', azzurro: 'Azzurro', blu: 'Blu',
  viola: 'Viola', rosa: 'Rosa'
}

export function toOklch(hex: string): { l: number, c: number, h: number } {
  const o = oklch(hex)
  if (!o) throw new Error(`Invalid colour: ${hex}`)
  return { l: o.l, c: o.c, h: o.h ?? 0 }
}

const inHue = (h: number, from: number, to: number) => h >= from && h <= to
const isNavy = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 230, 275) && l < 0.45 && c < 0.13
const isBeige = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 40, 100) && c < 0.09 && l >= 0.6
const isBrown = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 20, 90) && c < 0.12 && l < 0.5

// Cream and olive go with almost anything (Italmoda Pisani's colour guide); denim is handled by category in score.ts.
const isCream = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 60, 100) && c < 0.07 && l > 0.85
const isOlive = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 95, 135) && c < 0.1 && l < 0.6

export function isNeutral(hex: string): boolean {
  const o = toOklch(hex)
  return o.c < 0.04 || isNavy(o) || isBeige(o) || isBrown(o) || isCream(o) || isOlive(o)
}

const HUES: [number, ColorFamily][] = [[40, 'rosso'], [70, 'arancione'], [110, 'giallo'], [180, 'verde'],
  [230, 'azzurro'], [275, 'blu'], [320, 'viola'], [350, 'rosa'], [360, 'rosso']]

export function colorFamily(hex: string): ColorFamily {
  const o = toOklch(hex)
  if (o.l < 0.25) return 'nero'
  if (o.l > 0.92 && o.c < 0.04) return 'bianco'
  if (isNavy(o)) return 'blu_scuro'
  if (isBeige(o)) return 'beige'
  if (isBrown(o)) return 'marrone'
  if (o.c < 0.04) return 'grigio'
  const family = HUES.find(([to]) => o.h < to)?.[1] ?? 'rosso'
  // In Italian a light blue is "azzurro" even when its hue sits in the blue range.
  return family === 'blu' && o.l >= 0.72 ? 'azzurro' : family
}
