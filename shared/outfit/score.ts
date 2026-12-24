import { colorFamily, isNeutral, toOklch, type ColorFamily, type ColourPair } from '../color'
import type { OutfitRuleId, Season } from '../domain'
import type { OutfitGarment } from './generate'
import { matchPalette, type Palette } from './palettes'
import { SLOT_WEIGHT, visibleWeight } from './visibility'

// The generator scores thousands of combinations built from the same few hex values.
const cache = new Map<string, { neutral: boolean, l: number, c: number, h: number }>()
function info(hex: string) {
  let v = cache.get(hex)
  if (!v) cache.set(hex, v = { neutral: isNeutral(hex), ...toOklch(hex) })
  return v
}

const hueDist = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const circularMid = (a: number, b: number) => { const d = ((b - a + 540) % 360) - 180; return (a + d / 2 + 360) % 360 }

const SAME_FAMILY_DEG = 30 // tone-on-tone and analogous hues count as one accent
const ACCENT_MIN_WEIGHT = 0.3 // a small trim doesn't count as an accent of its own
const COMPLEMENT_TOLERANCE_DEG = 20
const TRIAD_TOLERANCE_DEG = 25
const VIVID = 0.11 // OKLCH chroma from which a colour reads as bright rather than muted
const BIG = 0.8 // visual weight from which a garment is a big surface
// How much of the outfit a garment covers: a loud colour belongs on a small one (Goethe's light/area rule).
const isRed = (h: number) => h >= 15 && h <= 45
const isGreen = (h: number) => h >= 125 && h <= 165

// Bigger palettes are harder to hit, so they say more; the owner's own count most.
const PALETTE_BONUS: Record<number | 'own', number> = { 2: 0.75, 3: 1.25, 4: 1.75, own: 2 }

// The owner's liked outfits carry one patterned piece (camo, check, a graphic) and keep the rest plain.
const STATEMENT_VISIBLE = 0.5 // a graphic tee under a sweatshirt (0.36) is a hem, not a statement
// An all-over pattern shows wherever the garment does: a check shirt under a knit and a coat still has its collar and cuffs.
const ALL_OVER_VISIBLE = 0.15
// More than a tried colour combination adds (PALETTE_BONUS), so two loud pieces never win on colour alone.
const TWO_STATEMENTS = 3
const WIDE_BOTTOM = 0.25 // wide or baggy trousers in ten of the owner's eleven liked outfits

/** The owner's taste from the settings: rules turned off and their own colour pairs. */
export type Taste = { rulesOff?: OutfitRuleId[], pairs?: ColourPair[] }
export type ScoreContext = { season?: Season, pinned?: Set<string>, taste?: Taste }
type Cluster = { h: number, hex: string, weight: number, garments: Set<string>, lightness: number[], chroma: number[], big: Set<string> }

// Jeans are neutral whatever their blue (denim goes with everything); a blue shirt stays a colour.
const neutralIn = (g: OutfitGarment, hex: string) => g.typeId === 'jeans' || info(hex).neutral

// The accent hues that count: non-neutral colours grouped by family, heaviest first.
function accentHues(garments: OutfitGarment[]): Cluster[] {
  const clusters: Cluster[] = []
  const accents = garments.flatMap(g => g.colors.filter(c => !neutralIn(g, c.hex)).map(c => ({ g, w: c.weight, hex: c.hex, ...info(c.hex) })))
    .sort((a, b) => b.w - a.w)
  for (const a of accents) {
    let c = clusters.find(c => hueDist(c.h, a.h) <= SAME_FAMILY_DEG)
    if (!c) clusters.push(c = { h: a.h, hex: a.hex, weight: 0, garments: new Set(), lightness: [], chroma: [], big: new Set() })
    c.weight += a.w; c.garments.add(a.g.id); c.lightness.push(a.l); c.chroma.push(a.c)
    if (a.c >= VIVID && a.w >= ACCENT_MIN_WEIGHT && SLOT_WEIGHT[a.g.slot] >= BIG) c.big.add(a.g.id)
  }
  return clusters.filter(c => c.weight >= ACCENT_MIN_WEIGHT)
}

const isToneOnTone = (c: Cluster) => c.garments.size >= 2 && Math.max(...c.lightness) - Math.min(...c.lightness) >= 0.15
const isComplementary = (a: Cluster, b: Cluster) => Math.abs(hueDist(a.h, b.h) - 180) <= COMPLEMENT_TOLERANCE_DEG
const isVivid = (c: Cluster) => Math.max(...c.chroma) >= VIVID
const sameIntensity = (cs: Cluster[]) => cs.every(isVivid) || !cs.some(isVivid)
const family = (c: Cluster) => colorFamily(c.hex)

const isTriad = (cs: Cluster[]) => cs.length === 3 && cs.every((a, i) => cs.slice(i + 1).every(b => Math.abs(hueDist(a.h, b.h) - 120) <= TRIAD_TOLERANCE_DEG))
/** Base colour first, then the two either side of its complement; null when the trio is not split-complementary. */
function splitComplementary(cs: Cluster[]): Cluster[] | null {
  if (cs.length !== 3) return null
  for (const base of cs) {
    const [b, c] = cs.filter(x => x !== base) as [Cluster, Cluster]
    const spread = hueDist(b.h, c.h)
    if (spread >= 30 && spread <= 100 && hueDist(circularMid(b.h, c.h), base.h) >= 155) return [base, b, c]
  }
  return null
}

// Area-weighted lightness of the neutral surfaces: low means a dark outfit.
function neutralLightness(garments: OutfitGarment[]): number | null {
  let sum = 0, area = 0
  for (const g of garments) for (const c of g.colors) {
    if (!neutralIn(g, c.hex)) continue
    const w = c.weight * SLOT_WEIGHT[g.slot]
    sum += info(c.hex).l * w; area += w
  }
  return area ? sum / area : null
}
const TINT = 0.025 // OKLCH chroma under which a neutral has no hue to speak of (black, white, grey)
const TONAL_DEG = 40 // muted earth hues drift more than vivid ones: olive, khaki and cream are one family
const DARK = 0.3

/** Olive, khaki and cream (or browns) across the outfit at different lightness: the heaviest tint, or null. */
function neutralTone(garments: OutfitGarment[]): string | null {
  const tints = garments.flatMap(g => g.typeId === 'jeans'
    ? []
    : g.colors.filter(c => c.weight >= ACCENT_MIN_WEIGHT && info(c.hex).c >= TINT).map(c => ({ g, hex: c.hex, w: c.weight * SLOT_WEIGHT[g.slot], ...info(c.hex) })))
    .sort((a, b) => b.w - a.w)
  if (new Set(tints.map(t => t.g.id)).size < 2 || !tints.every(t => hueDist(t.h, tints[0]!.h) <= TONAL_DEG)) return null
  const ls = tints.map(t => t.l)
  return Math.max(...ls) - Math.min(...ls) >= 0.15 ? tints[0]!.hex : null
}

const NEAR_BLACK = 0.35 // OKLCH lightness under which a brown or a grey reads as almost black
const CLOSE_LIGHTNESS = 0.12
const WARM_TIE = 0.04 // chroma from which a brown or beige is clearly warm, not a greige
const NEAR_BLACK_BROWN = 3

/**
 * A brown almost as dark as the black beside it looks like a black that does not match,
 * unless another clearly warm brown or beige makes the brown look meant.
 */
function nearBlackBrownClash(garments: OutfitGarment[]): boolean {
  const main = (g: OutfitGarment) => g.colors[0] && info(g.colors[0].hex)
  const darkBrowns = garments.filter((g) => {
    const m = main(g)
    return m && colorFamily(g.colors[0]!.hex) === 'brown' && m.l < NEAR_BLACK && m.c >= TINT / 2
  })
  return darkBrowns.some((brown) => {
    const l = main(brown)!.l
    const besideBlack = garments.some((g) => {
      const m = main(g)
      return g !== brown && m && ['black', 'grey'].includes(colorFamily(g.colors[0]!.hex)) && Math.abs(m.l - l) < CLOSE_LIGHTNESS
    })
    const tied = garments.some(g => g !== brown && g.colors.some(c =>
      c.weight >= ACCENT_MIN_WEIGHT && ['brown', 'beige'].includes(colorFamily(c.hex)) && info(c.hex).c >= WARM_TIE))
    return besideBlack && !tied
  })
}

const NEVER_PAIR = -5 // as good as a ban: the owner said never
const ALWAYS_PAIR = 1

/** Two different garments carry the pair's two colours (a striped shirt alone is not a pair). */
function wears(garments: OutfitGarment[], { a, b }: ColourPair): boolean {
  const families = garments.map(g => new Set(g.colors.filter(c => c.weight >= ACCENT_MIN_WEIGHT).map(c => colorFamily(c.hex))))
  return families.some((x, i) => x.has(a) && families.some((y, j) => j !== i && y.has(b)))
}

const isDarkWithAccent = (garments: OutfitGarment[], hues: Cluster[]) =>
  hues.length === 1 && isVivid(hues[0]!) && (neutralLightness(garments) ?? 1) < 0.4

type ColourRule = 'neutrals' | 'toneOnTone' | 'darkAccent' | 'oneAccent' | 'complementary' | 'twoAccents' | 'splitComplementary' | 'triad' | 'manyAccents'
/** The colour rule behind an outfit and the colours it names; the app puts it in words (rules.<rule>). */
export type OutfitRule = { rule: ColourRule | 'own', colours: ColorFamily[], palette: Palette | null }

/** The colour rule behind an outfit, so a proposal explains itself. */
export function outfitRule(garments: OutfitGarment[]): OutfitRule {
  const palette = matchPalette(garments)
  if (palette?.own) return { rule: 'own', colours: [], palette }
  // A dictionary match says where the combination comes from; the rule still says what it is.
  return { ...colourRule(garments), palette }
}

function colourRule(garments: OutfitGarment[]): { rule: ColourRule, colours: ColorFamily[] } {
  const hues = accentHues(garments)
  if (hues.length === 0) {
    const tone = neutralTone(garments)
    return tone ? { rule: 'toneOnTone', colours: [colorFamily(tone)] } : { rule: 'neutrals', colours: [] }
  }
  if (hues.length === 1) {
    const colours = [family(hues[0]!)]
    if (isToneOnTone(hues[0]!)) return { rule: 'toneOnTone', colours }
    return { rule: isDarkWithAccent(garments, hues) ? 'darkAccent' : 'oneAccent', colours }
  }
  if (hues.length === 2) {
    const [a, b] = hues as [Cluster, Cluster]
    return { rule: isComplementary(a, b) ? 'complementary' : 'twoAccents', colours: [family(a), family(b)] }
  }
  const split = splitComplementary(hues)
  if (split) return { rule: 'splitComplementary', colours: split.map(family) }
  if (isTriad(hues)) return { rule: 'triad', colours: hues.map(family) }
  return { rule: 'manyAccents', colours: [] }
}

/**
 * Higher is better. Neutrals + at most one accent, tone-on-tone and analogous hues, one complementary pair,
 * and from the colour guide: split complementary and triads at equal intensity, loud colours on small garments,
 * dark + one strong accent, a pinned accessory that stands out, never loud red with loud green, season lightness,
 * and no near-black brown passing for black.
 */
export function scoreOutfit(garments: OutfitGarment[], ctx: ScoreContext = {}): number {
  const hues = accentHues(garments)
  const palette = matchPalette(garments)
  const on = (rule: OutfitRuleId) => !ctx.taste?.rulesOff?.includes(rule)

  let score = 0
  // Spec: "neutrals plus at most one accent colour", so zero accents is as good as one.
  if (hues.length === 0) {
    score += 3
    if (neutralTone(garments)) score += 1 // like tone-on-tone with an accent
  } else if (hues.length === 1) {
    score += 3
    if (isToneOnTone(hues[0]!)) score += 1
    if (isDarkWithAccent(garments, hues)) score += 1
  } else if (hues.length === 2) {
    const [a, b] = hues as [Cluster, Cluster]
    if (isComplementary(a, b)) {
      score += 2
      if (new Set([...a.garments, ...b.garments]).size > 2) score -= 1.5
    } else {
      score += 0.5
    }
  } else if (hues.length === 3 && (splitComplementary(hues) || isTriad(hues))) {
    score += 1.5
    if (!sameIntensity(hues)) score -= 1
  } else {
    score -= 2 * (hues.length - 2)
  }
  // A tried combination (the owner's own, or Wada's dictionary) is good as it is, however many hues it has.
  if (palette) score = Math.max(score, 3) + (palette.own ? PALETTE_BONUS.own : PALETTE_BONUS[palette.colors.length] ?? 0)

  // Two loud colours each on a big garment shout; one of them belongs on the shoes or the cap.
  if (on('twoLoudBig') && hues.length >= 2 && new Set(hues.flatMap(c => [...c.big])).size >= 2) score -= 1
  if (on('redGreen') && !palette && hues.some(c => isRed(c.h) && isVivid(c)) && hues.some(c => isGreen(c.h) && isVivid(c))) score -= 3
  if (on('nearBlackBrown') && !palette?.own && nearBlackBrownClash(garments)) score -= NEAR_BLACK_BROWN

  const pinnedAccessories = garments.filter(g => g.slot === 'accessories' && ctx.pinned?.has(g.id))
  if (pinnedAccessories.length) {
    const chroma = (gs: OutfitGarment[]) => Math.max(0, ...gs.flatMap(g => g.colors.map(c => info(c.hex).c)))
    if (chroma(pinnedAccessories) > chroma(garments.filter(g => g.slot !== 'accessories')) + 0.05) score += 0.5
  }

  const dominant = garments.map(g => g.colors[0] ? info(g.colors[0].hex).l : 0.5)
  // Everything at one lightness looks flat, except total black, which the owner wears on purpose.
  if (on('flatLightness') && Math.max(...dominant) - Math.min(...dominant) < 0.1 && Math.max(...dominant) >= DARK) score -= 0.5
  // Summer leans light, winter dark: a preference, never a ban.
  const area = garments.reduce((s, g) => s + SLOT_WEIGHT[g.slot], 0)
  const lightness = garments.reduce((s, g, i) => s + dominant[i]! * SLOT_WEIGHT[g.slot], 0) / (area || 1)
  if (on('seasonLightness') && ((ctx.season === 'hot' && lightness >= 0.65) || (ctx.season === 'cold' && lightness <= 0.45))) score += 0.5

  const statements = garments.filter(g => g.pattern && g.pattern !== 'solid'
    && visibleWeight(g, garments) >= (g.pattern === 'graphic' ? STATEMENT_VISIBLE : ALL_OVER_VISIBLE))
  if (on('twoStatements') && statements.length >= 2) score -= TWO_STATEMENTS
  if (on('wideBottom') && garments.some(g => g.slot === 'bottom' && g.fit === 'wide')) score += WIDE_BOTTOM
  for (const pair of ctx.taste?.pairs ?? []) if (wears(garments, pair)) score += pair.kind === 'never' ? NEVER_PAIR : ALWAYS_PAIR
  return score
}
