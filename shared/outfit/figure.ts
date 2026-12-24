import type { Slot } from '../domain'

/** Where a garment sits on the outfit panel (3:4), in percent of it. anchor: the edge the garment keeps to. */
export type FigureBox = { top: number, left: number, width: number, height: number, z: number, anchor: 'top' | 'bottom' }
type Placeable = { id: string, slot: Slot | null, typeId: string | null }

// Landmarks of the invisible body, percent of the panel height.
const NECK = 7
const WAIST = 45 // trousers start here; a waist-length top ends a little lower, over the waistband
const FLOOR = 99

// Where each top ends: a t-shirt over the waistband, a coat down to mid-thigh.
const HEM: Record<string, number> = {
  't-shirts-tops': 50, 'polos': 50, 'shirts': 53, 'sweatshirts': 50, 'sweaters-cardigans': 51, 'vests': 48,
  'jackets': 51, 'blazers': 57, 'coats': 68
}
const DEFAULT_HEM = 50
const LONG_HEM = 54 // longer tops keep to the neck; shorter ones to the hem, so the waist overlap never opens
// Leg length from the waist: trousers to the ankle, shorts above the knee.
const LEG: Record<string, number> = { shorts: 21, skirts: 28 }
const DEFAULT_LEG = 44
const DRESS_HEM: Record<string, number> = { dresses: 78, jumpsuits: 89 }
const DEFAULT_DRESS_HEM = 78
// Shoe height: boots rise over the trousers, ballet flats barely show.
const SHOE: Record<string, number> = { 'boots': 17, 'heels': 13, 'sneakers': 12, 'dress-shoes': 10, 'loafers': 10, 'sandals-slides': 10, 'ballet-flats': 9 }
const DEFAULT_SHOE = 12

// Layers outermost first: the coat in front on the left, the inner ones peeking out on the right.
const TORSO: Slot[] = ['outerwear', 'layer', 'top']
const LAYER_STEP = 16 // between two layers: enough for each to show its own shape
const LAYER_NARROWER = 10 // each extra layer narrows them all, so the fan stays inside the panel

const torsoBox = (typeId: string | null): FigureBox => {
  const hem = HEM[typeId ?? ''] ?? DEFAULT_HEM
  return { top: NECK, left: 18, width: 64, height: hem - NECK, z: 30, anchor: hem >= LONG_HEM ? 'top' : 'bottom' }
}

function boxOf(g: Placeable): FigureBox | null {
  const type = g.typeId ?? ''
  switch (g.slot) {
    case 'head': return { top: 0, left: 37, width: 26, height: NECK + 2, z: 50, anchor: 'bottom' }
    case 'dress': return { top: NECK + 1, left: 22, width: 56, height: (DRESS_HEM[type] ?? DEFAULT_DRESS_HEM) - NECK - 1, z: 30, anchor: 'top' }
    case 'bottom': return { top: WAIST, left: 30, width: 40, height: LEG[type] ?? DEFAULT_LEG, z: 10, anchor: 'top' }
    case 'feet': {
      const h = SHOE[type] ?? DEFAULT_SHOE
      return { top: FLOOR - h, left: 30, width: 40, height: h, z: 40, anchor: 'bottom' }
    }
    default: return null // accessories sit beside the body, drawn by the component
  }
}

/** The outfit as worn by an invisible body: every garment in its place, at body scale, overlapping like on a person. */
export function placeOutfit<G extends Placeable>(garments: G[]): { garment: G, box: FigureBox }[] {
  const torso = TORSO.flatMap(s => garments.filter(g => g.slot === s))
  const hasDress = garments.some(g => g.slot === 'dress')
  const narrower = (torso.length - 1) * LAYER_NARROWER
  const placed = torso.map((garment, i) => {
    const base = torsoBox(garment.typeId)
    const shift = (i - (torso.length - 1) / 2) * LAYER_STEP
    // Over a dress the outer layer is in front of it; otherwise outer layers cover the inner ones.
    const z = base.z + torso.length - i + (hasDress && garment.slot === 'outerwear' ? 5 : 0)
    return { garment, box: { ...base, left: base.left + narrower / 2 + shift, width: base.width - narrower, top: base.top + i * 2, z } }
  })
  for (const garment of garments) {
    if (garment.slot && TORSO.includes(garment.slot)) continue
    const box = boxOf(garment)
    if (box) placed.push({ garment, box })
  }
  return placed
}
