// What the API sends to the app. The server builds these from its database rows (server/utils).
import type { ColorFamily, ColourPair } from './color'
import type { Fit, Gender, GarmentColor, GarmentStatus, GenderSetting, OutfitRuleId, Pattern, Season, Section, Slot, Style, Suggestable } from './domain'

export type Garment = {
  id: string
  status: GarmentStatus
  typeId: string | null
  slot: Slot | null
  name: string | null
  colors: GarmentColor[]
  styles: Style[]
  seasons: Season[]
  pattern: Pattern | null
  fit: Fit | null
  suggested: Suggestable[]
  notes: string | null
  brand: string | null
  sourceUrl: string | null
  originalPath: string
  cutoutPath: string | null
  thumbPath: string | null
  useOriginal: boolean
  error: string | null
  createdAt: number
  confirmedAt: number | null
}
export type GarmentDTO = Garment & { cutoutUrl: string | null, thumbUrl: string | null, originalUrl: string, typeLabel: string | null }
export type GarmentCounts = { processing: number, review: number, error: number }

export type GarmentType = { id: string, slot: Slot, label: string, builtin: boolean, section: Section, gender: Gender, position: number }

export type Outfit = { id: string, name: string | null, style: Style | null, season: Season | null, origin: 'manual' | 'generated', createdAt: number }
export type OutfitDTO = Outfit & { garments: GarmentDTO[], incomplete: boolean }
export type OutfitItem = { slot: Slot, garmentId: string }

/** One generated outfit; `key` identifies the combination (the sorted garment ids). */
export type ProposalDTO = { key: string, score: number, garments: GarmentDTO[] }
export type GenerateResult = { missing: Slot[], proposals: ProposalDTO[] }

/** A link import waiting for the owner to pick a photo. */
export type Preview = { previewId: string, name: string, brand: string | null, images: string[], suggested: number }

export type Settings = { gender: GenderSetting, ai: boolean, rulesOff: OutfitRuleId[], colourPairs: ColourPair[] }

/** "Acquisti": a garment worth buying, labelled for the page; example = the owner's garments it would be worn with. */
export type PurchaseDTO = { typeId: string, typeLabel: string, slot: Slot, hex: string, family: ColorFamily, styles: Style[], seasons: Season[], unlocks: number, example: GarmentDTO[], palettes: string[] }
export type GapDTO = { style: Style, season: Season, items: PurchaseDTO[], unlocks: number }
export type PurchasesResult = { garments: number, gaps: GapDTO[], more: PurchaseDTO[] }
