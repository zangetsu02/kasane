import { REQUIRED_SLOTS, SINGLE_SLOTS, type Slot } from '../domain'

export function validateOutfit(items: { slot: Slot, garmentId: string }[]): { ok: boolean, missing: Slot[], duplicates: Slot[] } {
  const count = (s: Slot) => items.filter(i => i.slot === s).length
  const missing = REQUIRED_SLOTS.filter(s => count(s) === 0)
  const duplicates = SINGLE_SLOTS.filter(s => count(s) > 1)
  return { ok: !missing.length && !duplicates.length, missing, duplicates }
}
