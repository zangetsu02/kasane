import { describe, expect, it } from 'vitest'
import type { Formality, Season, Slot } from '../../shared/domain'
import { generateOutfits, type OutfitGarment } from '../../shared/outfit/generate'

let n = 0
const g = (slot: Slot, hex: string, over: Partial<OutfitGarment> = {}): OutfitGarment => ({
  id: `${slot}-${n++}`, slot, typeId: `${slot}-x`, colors: [{ hex, weight: 1 }],
  formality: ['casual', 'smart'] as Formality[], seasons: ['caldo', 'mezza', 'freddo'] as Season[], ...over
})
const basics = () => [
  g('sopra_base', '#f5f5f5'), g('sopra_base', '#1f2a44'), g('sopra_base', '#d62828'),
  g('sotto', '#345078'), g('sotto', '#d2b48c'),
  g('piedi', '#f5f5f5'), g('piedi', '#5c4033')
]
const slotsOf = (w: OutfitGarment[], ids: string[]) => ids.map(id => w.find(x => x.id === id)!.slot)

describe('generateOutfits', () => {
  it('never adds outerwear or layers when it is hot', () => {
    const w = [...basics(), g('capospalla', '#111111'), g('sopra_strato', '#808080')]
    const r = generateOutfits(w, { formality: 'casual', season: 'caldo' }, {})
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('capospalla')
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('sopra_strato')
  })

  it('requires outerwear in the cold and reports it when there is none', () => {
    const r = generateOutfits(basics(), { formality: 'casual', season: 'freddo' }, {})
    expect(r).toEqual({ proposals: [], missing: ['capospalla'] })
  })

  it('always includes outerwear in the cold when available', () => {
    const w = [...basics(), g('capospalla', '#111111')]
    const r = generateOutfits(w, { formality: 'casual', season: 'freddo' }, {})
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).toContain('capospalla')
  })

  it('keeps a pinned garment even if it does not match the occasion', () => {
    const shoes = g('piedi', '#111111', { formality: ['elegante'], seasons: ['freddo'] })
    const r = generateOutfits([...basics(), shoes], { formality: 'casual', season: 'caldo' }, { pinned: [shoes.id] })
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(p.garmentIds).toContain(shoes.id)
  })

  it('only uses garments that match both formality and season', () => {
    const winterOnly = g('sopra_base', '#ffffff', { seasons: ['freddo'] })
    const r = generateOutfits([...basics(), winterOnly], { formality: 'casual', season: 'caldo' }, { count: 50 })
    for (const p of r.proposals) expect(p.garmentIds).not.toContain(winterOnly.id)
  })

  it('adds hats and accessories only when pinned', () => {
    const hat = g('testa', '#111111')
    const r = generateOutfits([...basics(), hat], { formality: 'casual', season: 'mezza' }, { count: 50 })
    for (const p of r.proposals) expect(p.garmentIds).not.toContain(hat.id)
  })

  it('offers a blazer for elegant occasions even when it is hot', () => {
    const el = { formality: ['elegante'] as Formality[] }
    const blazer = g('capospalla', '#1f2a44', { ...el, typeId: 'capospalla-blazer' })
    const w = [g('sopra_base', '#f5f5f5', el), g('sotto', '#111111', el), g('piedi', '#5c4033', el), blazer]
    const r = generateOutfits(w, { formality: 'elegante', season: 'caldo' }, { blazerTypeIds: ['capospalla-blazer'], count: 5 })
    expect(r.proposals.some(p => p.garmentIds.includes(blazer.id))).toBe(true)
  })

  it('returns different proposals when the previous ones are excluded', () => {
    const w = basics()
    const first = generateOutfits(w, { formality: 'casual', season: 'mezza' }, { count: 3 })
    const keys = first.proposals.map(p => [...p.garmentIds].sort().join(','))
    const second = generateOutfits(w, { formality: 'casual', season: 'mezza' }, { count: 3, exclude: keys })
    for (const p of second.proposals) expect(keys).not.toContain([...p.garmentIds].sort().join(','))
  })

  it('varies the garments across proposals instead of repeating the best one', () => {
    // All neutral: every combination scores the same, so variety must come from the selection.
    const w = [
      g('sopra_base', '#f5f5f5'), g('sopra_base', '#1f2a44'), g('sopra_base', '#808080'),
      g('sotto', '#111111'), g('sotto', '#d2b48c'), g('sotto', '#5c4033'),
      g('piedi', '#f5f5f5'), g('piedi', '#111111'), g('piedi', '#5c4033')
    ]
    const r = generateOutfits(w, { formality: 'casual', season: 'caldo' }, { count: 3 })
    const tops = r.proposals.map(p => p.garmentIds.find(id => id.startsWith('sopra_base')))
    expect(new Set(tops).size).toBe(3)
  })

  it('is deterministic for a given seed', () => {
    const w = basics()
    const a = generateOutfits(w, { formality: 'casual', season: 'mezza' }, { seed: 7 })
    expect(generateOutfits(w, { formality: 'casual', season: 'mezza' }, { seed: 7 })).toEqual(a)
  })

  it('reports all required slots when the wardrobe is empty', () => {
    expect(generateOutfits([], { formality: 'casual', season: 'mezza' }, {})).toEqual({ proposals: [], missing: ['sopra_base', 'sotto', 'piedi'] })
  })

  it('handles a large wardrobe quickly and returns sorted unique proposals', () => {
    const hues = ['#f5f5f5', '#1f2a44', '#d62828', '#228b22', '#808080', '#d2b48c', '#111111', '#96bee1']
    const w = [
      ...Array.from({ length: 40 }, (_, i) => g('sopra_base', hues[i % 8]!)),
      ...Array.from({ length: 30 }, (_, i) => g('sotto', hues[(i + 3) % 8]!)),
      ...Array.from({ length: 20 }, (_, i) => g('piedi', hues[(i + 5) % 8]!))
    ]
    const t = performance.now()
    const r = generateOutfits(w, { formality: 'casual', season: 'caldo' }, { seed: 1 })
    expect(performance.now() - t).toBeLessThan(500)
    expect(r.proposals).toHaveLength(5)
    expect(new Set(r.proposals.map(p => p.garmentIds.join())).size).toBe(5)
    const scores = r.proposals.map(p => p.score)
    expect([...scores].sort((a, b) => b - a)).toEqual(scores)
  })
  it('proposes dresses with shoes when there are no tops and bottoms', () => {
    const w = [g('intero', '#1f2a44'), g('intero', '#d62828'), g('piedi', '#f5f5f5')]
    const r = generateOutfits(w, { formality: 'casual', season: 'caldo' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals).toHaveLength(2)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds).sort()).toEqual(['intero', 'piedi'])
  })
  it('mixes dresses and top-plus-bottom outfits, never both at once', () => {
    const w = [...basics(), g('intero', '#1f2a44')]
    const r = generateOutfits(w, { formality: 'casual', season: 'caldo' }, { count: 20 })
    const kinds = r.proposals.map(p => slotsOf(w, p.garmentIds))
    expect(kinds.some(k => k.includes('intero'))).toBe(true)
    expect(kinds.some(k => k.includes('sopra_base'))).toBe(true)
    for (const k of kinds) expect(k.includes('intero') && (k.includes('sopra_base') || k.includes('sotto'))).toBe(false)
  })
  it('builds around a pinned dress, and leaves dresses out around a pinned top', () => {
    const w = [...basics(), g('intero', '#1f2a44')]
    const dress = w.at(-1)!
    for (const p of generateOutfits(w, { formality: 'casual', season: 'caldo' }, { pinned: [dress.id] }).proposals) expect(slotsOf(w, p.garmentIds).sort()).toEqual(['intero', 'piedi'])
    for (const p of generateOutfits(w, { formality: 'casual', season: 'caldo' }, { pinned: [w[0]!.id], count: 20 }).proposals) expect(p.garmentIds).not.toContain(dress.id)
  })
  it('reports top and bottom as missing only when there is no dress either', () => {
    const r = generateOutfits([g('sopra_base', '#f5f5f5'), g('piedi', '#f5f5f5')], { formality: 'casual', season: 'caldo' }, {})
    expect(r.missing).toEqual(['sotto'])
  })
})
