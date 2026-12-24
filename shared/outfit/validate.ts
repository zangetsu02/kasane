import { REQUIRED_SLOTS, SINGLE_SLOTS, type Slot } from '../domain'

// A dress or jumpsuit (intero) stands in for top and bottom, and does not go with them.
const BODY: Slot[] = ['sopra_base', 'sotto']
/** True when two slots cannot be in the same outfit (a dress with a top or a bottom). */
export const clashes = (a: Slot, b: Slot) => (a === 'intero' && BODY.includes(b)) || (b === 'intero' && BODY.includes(a))

export function validateOutfit(items: { slot: Slot, garmentId: string }[]): { ok: boolean, missing: Slot[], duplicates: Slot[] } {
  const count = (s: Slot) => items.filter(i => i.slot === s).length
  const dress = count('intero') > 0
  const missing = REQUIRED_SLOTS.filter(s => count(s) === 0 && !(dress && BODY.includes(s)))
  const duplicates = SINGLE_SLOTS.filter(s => count(s) > 1 || (dress && BODY.includes(s) && count(s) > 0))
  return { ok: !missing.length && !duplicates.length, missing, duplicates }
}
