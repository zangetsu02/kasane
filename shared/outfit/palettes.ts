import { differenceCiede2000 } from 'culori'
import { isNeutral } from '../color'
import type { OutfitGarment } from './generate'
import { visibleWeight } from './visibility'
import wada from './wada-combinations.json'

export type Palette = { name: string, colors: string[], own: boolean }

// The owner's combinations, sampled from their screenshots (2026-12-23). The camo band is the average of the print.
// Named by a key the app puts in words (palettes.<name>); Wada's keep their number, a proper name.
export const OWN_PALETTES: Palette[] = [
  { name: 'camoBlackPink', colors: ['#7d6c57', '#111111', '#efacc9'] },
  { name: 'greyOffWhiteDarkRed', colors: ['#b4b5b2', '#f5f3ef', '#832026'] },
  { name: 'brownYellowDarkGreen', colors: ['#6c5744', '#e5dd34', '#3c6333'] },
  { name: 'blackAnthraciteRed', colors: ['#111111', '#1e1e1e', '#d7242e'] }
].map(p => ({ ...p, own: true }))

// Sanzo Wada, "A Dictionary of Color Combinations" (1933): 348 combinations of 2–4 colours, numbered as in the book.
// Data: github.com/mattdesl/dictionary-of-colour-combinations (MIT).
export const WADA_PALETTES: Palette[] = Object.entries(wada as Record<string, string[]>)
  .map(([n, colors]) => ({ name: `Wada n. ${n}`, colors, own: false }))

// Owner's first, then bigger palettes: a four-colour match says more than a two-colour one.
const PALETTES = [...OWN_PALETTES, ...[...WADA_PALETTES].sort((a, b) => b.colors.length - a.colors.length)]

const MATCH_DELTA_E = 10 // CIEDE2000: close enough to read as the same colour on a garment
const SIGNIFICANT_WEIGHT = 0.3 // a small trim neither fulfils nor breaks a palette
// Of what shows of the outfit: the palette must be most of it, and each of its colours more than a detail.
// Neutrals outside it (black shoes, a navy belt) fit in what is left.
const PALETTE_SHARE = 0.6
const COLOUR_SHARE = 0.12 // more than a pair of shoes or a tee hidden under two layers

const deltaE = differenceCiede2000()
const PALETTE_COLORS = [...new Set(PALETTES.flatMap(p => p.colors))]
const paletteIndex = PALETTES.map(p => p.colors.map(c => PALETTE_COLORS.indexOf(c)))
// Neutrals plus one colour is already the app's own rule: the dictionary counts where it pairs two real colours.
const usable = PALETTES.map(p => p.own || p.colors.filter(c => !isNeutral(c)).length >= 2)
// The generator checks thousands of outfits built from a few hex values: cache which palette colours each one matches.
const closeTo = new Map<string, Set<number>>()
function close(hex: string): Set<number> {
  let s = closeTo.get(hex)
  if (!s) closeTo.set(hex, s = new Set(PALETTE_COLORS.flatMap((c, i) => deltaE(hex, c) < MATCH_DELTA_E ? [i] : [])))
  return s
}

/**
 * The first palette that makes the look: every colour of it shows, together they are most of the outfit,
 * and it covers every accent. Each colour is weighed by how much of it shows (a coat over shoes, a tee under
 * a sweatshirt hardly at all).
 */
export function matchPalette(garments: OutfitGarment[]): Palette | null {
  const colors = garments.flatMap((g) => {
    const shows = visibleWeight(g, garments)
    return g.colors.filter(c => c.weight >= SIGNIFICANT_WEIGHT)
      .map(c => ({ near: close(c.hex), accent: g.typeId !== 'jeans' && !isNeutral(c.hex), weight: c.weight * shows }))
  })
  const total = colors.reduce((s, c) => s + c.weight, 0) || 1
  const shareOf = (has: (near: Set<number>) => boolean) => colors.filter(c => has(c.near)).reduce((s, c) => s + c.weight, 0) / total
  const present = new Set(colors.flatMap(c => [...c.near]))
  const accents = colors.filter(c => c.accent).map(c => c.near)
  for (const [i, p] of PALETTES.entries()) {
    if (!usable[i]) continue
    const own = paletteIndex[i]!
    if (!own.every(c => present.has(c)) || !accents.every(a => own.some(c => a.has(c)))) continue
    if (shareOf(near => own.some(c => near.has(c))) < PALETTE_SHARE) continue
    if (own.some(c => shareOf(near => near.has(c)) < COLOUR_SHARE)) continue
    if (eachOnItsOwn(own, colors.map(c => c.near))) return p
  }
  return null
}

// Every palette colour needs a colour of its own in the outfit: one black garment is not "black and anthracite".
function eachOnItsOwn(palette: number[], outfit: Set<number>[], used = new Set<number>()): boolean {
  if (!palette.length) return true
  const [first, ...rest] = palette
  return outfit.some((near, j) => !used.has(j) && near.has(first!) && eachOnItsOwn(rest, outfit, new Set([...used, j])))
}

/** Colours the wardrobe lacks to complete a combination: every other colour of the palette is already there. */
export function missingColours(garments: OutfitGarment[]): Map<string, Palette[]> {
  const present = new Set(garments.flatMap(g => g.colors.filter(c => c.weight >= SIGNIFICANT_WEIGHT).flatMap(c => [...close(c.hex)])))
  const missing = new Map<string, Palette[]>()
  for (const [i, p] of PALETTES.entries()) {
    const absent = paletteIndex[i]!.filter(c => !present.has(c))
    if (!usable[i] || absent.length !== 1) continue
    const hex = PALETTE_COLORS[absent[0]!]!
    missing.set(hex, [...(missing.get(hex) ?? []), p])
  }
  return missing
}
