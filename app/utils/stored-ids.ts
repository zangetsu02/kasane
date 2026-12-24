// Style and season ids were Italian until the English rename; localStorage written before it still holds them.
const ITALIAN_IDS: Record<string, string> = { elegante: 'elegant', caldo: 'hot', mezza: 'mild', freddo: 'cold' }

/** A stored style or season id in its current form. */
export const currentId = (v: unknown): unknown => typeof v === 'string' ? ITALIAN_IDS[v] ?? v : v
