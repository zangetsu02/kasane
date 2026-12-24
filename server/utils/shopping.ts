import { eq } from 'drizzle-orm'
import { colorFamily } from '../../shared/color'
import { seasonOfMonth } from '../../shared/domain'
import { suggestPurchases, type Purchase } from '../../shared/outfit/shopping'
import type { PurchaseDTO, PurchasesResult } from '../../shared/types'
import { garments } from '../database/schema'
import { useDb } from './db'
import { toDTO, typeLabels } from './garments'
import { getSettings, taste } from './settings'

// Trying every category in every colour takes a moment: the answer is kept until the wardrobe or the setting changes.
let cache: { key: string, value: PurchasesResult } | null = null

export function purchases(): PurchasesResult {
  const ready = useDb().select().from(garments).where(eq(garments.status, 'ready')).all()
  const wardrobe = ready.filter(g => g.slot && g.typeId).map(g => ({ ...g, slot: g.slot!, typeId: g.typeId! }))
  const { gender } = getSettings()
  const owner = taste()
  const season = seasonOfMonth()
  const key = JSON.stringify([gender, season, owner, wardrobe.map(g => [g.id, g.slot, g.typeId, g.colors, g.styles, g.seasons])])
  if (cache?.key === key) return cache.value

  const r = suggestPurchases(wardrobe, { gender, season, taste: owner })
  const byId = new Map(ready.map(g => [g.id, g]))
  const labels = typeLabels()
  const dto = (p: Purchase): PurchaseDTO => ({
    ...p,
    typeLabel: labels.get(p.typeId) ?? p.typeId,
    family: colorFamily(p.hex),
    example: p.example.map(id => toDTO(byId.get(id)!, labels))
  })
  const value = { garments: wardrobe.length, gaps: r.gaps.map(g => ({ style: g.style, season: g.season, unlocks: g.unlocks, items: g.items.map(dto) })), more: r.more.map(dto) }
  cache = { key, value }
  return value
}
