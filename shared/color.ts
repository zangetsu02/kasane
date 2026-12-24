import { oklch } from 'culori'

export const COLOR_FAMILIES = ['black', 'white', 'grey', 'beige', 'brown', 'navy', 'red', 'orange',
  'yellow', 'green', 'light_blue', 'blue', 'purple', 'pink'] as const
export type ColorFamily = typeof COLOR_FAMILIES[number]

// The owner's own colour pairs: "never brown with black", "navy with black always works".
export const PAIR_KINDS = ['never', 'always'] as const
export type ColourPair = { a: ColorFamily, b: ColorFamily, kind: typeof PAIR_KINDS[number] }

export function toOklch(hex: string): { l: number, c: number, h: number } {
  const o = oklch(hex)
  if (!o) throw new Error(`Invalid colour: ${hex}`)
  return { l: o.l, c: o.c, h: o.h ?? 0 }
}

const inHue = (h: number, from: number, to: number) => h >= from && h <= to
// Raw denim leans violet (hue ~278); below 0.02 chroma a dark blue-grey is still charcoal.
const isNavy = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 230, 290) && l < 0.45 && c >= 0.02 && c < 0.13
const isBeige = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 40, 100) && c < 0.09 && l >= 0.6
const isBrown = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 20, 90) && c < 0.12 && l < 0.5

// Cream and olive go with almost anything (Italmoda Pisani's colour guide); cream is already inside isBeige.
// Denim is handled by category in score.ts.
const isOlive = ({ l, c, h }: ReturnType<typeof toOklch>) => inHue(h, 95, 135) && c < 0.1 && l < 0.6

export function isNeutral(hex: string): boolean {
  const o = toOklch(hex)
  return o.c < 0.04 || isNavy(o) || isBeige(o) || isBrown(o) || isOlive(o)
}

const HUES: [number, ColorFamily][] = [[40, 'red'], [70, 'orange'], [110, 'yellow'], [180, 'green'],
  [230, 'light_blue'], [275, 'blue'], [320, 'purple'], [350, 'pink'], [360, 'red']]

export function colorFamily(hex: string): ColorFamily {
  const o = toOklch(hex)
  if (o.l < 0.25) return 'black'
  if (o.l > 0.92 && o.c < 0.04) return 'white'
  if (isNavy(o)) return 'navy'
  if (isBeige(o)) return 'beige'
  if (isBrown(o)) return 'brown'
  if (o.c < 0.04) return 'grey'
  const family = HUES.find(([to]) => o.h < to)?.[1] ?? 'red'
  // Lightness changes the name: a light blue is "azzurro", a light red is pink, a dark pink is plum (purple).
  if (family === 'blue' && o.l >= 0.72) return 'light_blue'
  if (family === 'red' && o.l >= 0.75) return 'pink'
  if (family === 'pink' && o.l < 0.45) return 'purple'
  return family
}
