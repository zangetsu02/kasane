import { colorFamily, FAMILY_LABELS, isNeutral, toOklch } from '../color'
import type { OutfitGarment } from './generate'

// The generator scores thousands of combinations built from the same few hex values.
const cache = new Map<string, { neutral: boolean, l: number, h: number }>()
function info(hex: string) {
  let v = cache.get(hex)
  if (!v) cache.set(hex, v = { neutral: isNeutral(hex), ...toOklch(hex) })
  return v
}

const hueDist = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }

const SAME_FAMILY_DEG = 30 // tone-on-tone and analogous hues count as one accent
const ACCENT_MIN_WEIGHT = 0.3 // a small trim doesn't count as an accent of its own
const COMPLEMENT_TOLERANCE_DEG = 20

type Cluster = { h: number, hex: string, weight: number, garments: Set<string>, lightness: number[] }

// The accent hues that count: non-neutral colours grouped by family, heaviest first.
function accentHues(garments: OutfitGarment[]): Cluster[] {
  const clusters: Cluster[] = []
  const accents = garments.flatMap(g => g.colors.map(c => ({ g: g.id, w: c.weight, hex: c.hex, ...info(c.hex) })))
    .filter(a => !a.neutral).sort((a, b) => b.w - a.w)
  for (const a of accents) {
    const c = clusters.find(c => hueDist(c.h, a.h) <= SAME_FAMILY_DEG)
    if (c) { c.weight += a.w; c.garments.add(a.g); c.lightness.push(a.l) } else clusters.push({ h: a.h, hex: a.hex, weight: a.w, garments: new Set([a.g]), lightness: [a.l] })
  }
  return clusters.filter(c => c.weight >= ACCENT_MIN_WEIGHT)
}

const isToneOnTone = (c: Cluster) => c.garments.size >= 2 && Math.max(...c.lightness) - Math.min(...c.lightness) >= 0.15
const isComplementary = (a: Cluster, b: Cluster) => Math.abs(hueDist(a.h, b.h) - 180) <= COMPLEMENT_TOLERANCE_DEG
const family = (c: Cluster) => FAMILY_LABELS[colorFamily(c.hex)].toLowerCase()

/** The colour rule behind an outfit, in words, so a proposal explains itself. */
export function outfitRule(garments: OutfitGarment[]): string {
  const hues = accentHues(garments)
  if (hues.length === 0) return 'Solo neutri'
  if (hues.length === 1) return isToneOnTone(hues[0]!) ? `Tono su tono ${family(hues[0]!)}` : `Neutri e un accento ${family(hues[0]!)}`
  if (hues.length === 2) {
    const [a, b] = hues as [Cluster, Cluster]
    return isComplementary(a, b) ? `Complementari: ${family(a)} e ${family(b)}` : `Due accenti: ${family(a)} e ${family(b)}`
  }
  return 'Più accenti'
}

/** Higher is better. Rules from the spec: neutrals + one accent, tone-on-tone, analogous, one complementary pair. */
export function scoreOutfit(garments: OutfitGarment[]): number {
  const hues = accentHues(garments)

  let score = 0
  // Spec: "neutri + al massimo un colore d'accento" — zero accents is as good as one.
  if (hues.length === 0) {
    score += 3
  } else if (hues.length === 1) {
    score += 3
    if (isToneOnTone(hues[0]!)) score += 1
  } else if (hues.length === 2) {
    const [a, b] = hues as [Cluster, Cluster]
    if (isComplementary(a, b)) {
      score += 2
      if (new Set([...a.garments, ...b.garments]).size > 2) score -= 1.5
    } else {
      score += 0.5
    }
  } else {
    score -= 2 * (hues.length - 2)
  }

  const dominant = garments.map(g => g.colors[0] ? info(g.colors[0].hex).l : 0.5)
  if (Math.max(...dominant) - Math.min(...dominant) < 0.1) score -= 0.5
  return score
}
