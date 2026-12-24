import { scoreOutfit } from '../../shared/outfit/score'
import { describe, expect, it } from 'vitest'
import type { Style, Season, Slot } from '../../shared/domain'
import { generateOutfits, type OutfitGarment } from '../../shared/outfit/generate'

let n = 0
const g = (slot: Slot, hex: string, over: Partial<OutfitGarment> = {}): OutfitGarment => ({
  id: `${slot}-${n++}`, slot, typeId: `${slot}-x`, colors: [{ hex, weight: 1 }],
  styles: ['casual', 'minimal'] as Style[], seasons: ['caldo', 'mezza', 'freddo'] as Season[], ...over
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
    const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, {})
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('capospalla')
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('sopra_strato')
  })

  it('requires outerwear in the cold and reports it when there is none', () => {
    const r = generateOutfits(basics(), { style: 'casual', season: 'freddo' }, {})
    expect(r).toEqual({ proposals: [], missing: ['capospalla'] })
  })

  it('always includes outerwear in the cold when available', () => {
    const w = [...basics(), g('capospalla', '#111111')]
    const r = generateOutfits(w, { style: 'casual', season: 'freddo' }, {})
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).toContain('capospalla')
  })

  it('keeps a pinned garment even if it does not match the occasion', () => {
    const shoes = g('piedi', '#111111', { styles: ['elegante'], seasons: ['freddo'] })
    const r = generateOutfits([...basics(), shoes], { style: 'casual', season: 'caldo' }, { pinned: [shoes.id] })
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(p.garmentIds).toContain(shoes.id)
  })

  it('only uses garments that match both style and season', () => {
    const winterOnly = g('sopra_base', '#ffffff', { seasons: ['freddo'] })
    const r = generateOutfits([...basics(), winterOnly], { style: 'casual', season: 'caldo' }, { count: 50 })
    for (const p of r.proposals) expect(p.garmentIds).not.toContain(winterOnly.id)
  })

  it('adds hats and accessories only when pinned', () => {
    const hat = g('testa', '#111111')
    const r = generateOutfits([...basics(), hat], { style: 'casual', season: 'mezza' }, { count: 50 })
    for (const p of r.proposals) expect(p.garmentIds).not.toContain(hat.id)
  })

  it('offers a blazer for elegant occasions even when it is hot', () => {
    const el = { styles: ['elegante'] as Style[] }
    const blazer = g('capospalla', '#1f2a44', { ...el, typeId: 'capospalla-blazer' })
    const w = [g('sopra_base', '#f5f5f5', el), g('sotto', '#111111', el), g('piedi', '#5c4033', el), blazer]
    for (const style of ['elegante', 'minimal'] as Style[]) {
      const r = generateOutfits(w, { style, season: 'caldo' }, { blazerTypeIds: ['capospalla-blazer'], count: 5 })
      expect(r.proposals.some(p => p.garmentIds.includes(blazer.id)), style).toBe(true)
    }
    expect(generateOutfits(w, { style: 'casual', season: 'caldo' }, { blazerTypeIds: ['capospalla-blazer'], count: 5 }).proposals.some(p => p.garmentIds.includes(blazer.id))).toBe(false)
  })

  it('returns different proposals when the previous ones are excluded', () => {
    const w = basics()
    const first = generateOutfits(w, { style: 'casual', season: 'mezza' }, { count: 3 })
    const keys = first.proposals.map(p => [...p.garmentIds].sort().join(','))
    const second = generateOutfits(w, { style: 'casual', season: 'mezza' }, { count: 3, exclude: keys })
    for (const p of second.proposals) expect(keys).not.toContain([...p.garmentIds].sort().join(','))
  })

  it('varies the garments across proposals instead of repeating the best one', () => {
    // All neutral: every combination scores the same, so variety must come from the selection.
    const w = [
      g('sopra_base', '#f5f5f5'), g('sopra_base', '#1f2a44'), g('sopra_base', '#808080'),
      g('sotto', '#111111'), g('sotto', '#d2b48c'), g('sotto', '#5c4033'),
      g('piedi', '#f5f5f5'), g('piedi', '#111111'), g('piedi', '#5c4033')
    ]
    const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, { count: 3 })
    const tops = r.proposals.map(p => p.garmentIds.find(id => id.startsWith('sopra_base')))
    expect(new Set(tops).size).toBe(3)
  })

  it('is deterministic for a given seed', () => {
    const w = basics()
    const a = generateOutfits(w, { style: 'casual', season: 'mezza' }, { seed: 7 })
    expect(generateOutfits(w, { style: 'casual', season: 'mezza' }, { seed: 7 })).toEqual(a)
  })

  it('reports all required slots when the wardrobe is empty', () => {
    expect(generateOutfits([], { style: 'casual', season: 'mezza' }, {})).toEqual({ proposals: [], missing: ['sopra_base', 'sotto', 'piedi'] })
  })

  it('handles a large wardrobe quickly and returns sorted unique proposals', () => {
    const hues = ['#f5f5f5', '#1f2a44', '#d62828', '#228b22', '#808080', '#d2b48c', '#111111', '#96bee1']
    const w = [
      ...Array.from({ length: 40 }, (_, i) => g('sopra_base', hues[i % 8]!)),
      ...Array.from({ length: 30 }, (_, i) => g('sotto', hues[(i + 3) % 8]!)),
      ...Array.from({ length: 20 }, (_, i) => g('piedi', hues[(i + 5) % 8]!))
    ]
    const t = performance.now()
    const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, { seed: 1 })
    expect(performance.now() - t).toBeLessThan(500)
    expect(r.proposals).toHaveLength(5)
    expect(new Set(r.proposals.map(p => p.garmentIds.join())).size).toBe(5)
    const scores = r.proposals.map(p => p.score)
    expect([...scores].sort((a, b) => b - a)).toEqual(scores)
  })
  it('proposes dresses with shoes when there are no tops and bottoms', () => {
    const w = [g('intero', '#1f2a44'), g('intero', '#d62828'), g('piedi', '#f5f5f5')]
    const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals).toHaveLength(2)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds).sort()).toEqual(['intero', 'piedi'])
  })
  it('mixes dresses and top-plus-bottom outfits, never both at once', () => {
    const w = [...basics(), g('intero', '#1f2a44')]
    const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, { count: 20 })
    const kinds = r.proposals.map(p => slotsOf(w, p.garmentIds))
    expect(kinds.some(k => k.includes('intero'))).toBe(true)
    expect(kinds.some(k => k.includes('sopra_base'))).toBe(true)
    for (const k of kinds) expect(k.includes('intero') && (k.includes('sopra_base') || k.includes('sotto'))).toBe(false)
  })
  it('builds around a pinned dress, and leaves dresses out around a pinned top', () => {
    const w = [...basics(), g('intero', '#1f2a44')]
    const dress = w.at(-1)!
    for (const p of generateOutfits(w, { style: 'casual', season: 'caldo' }, { pinned: [dress.id] }).proposals) expect(slotsOf(w, p.garmentIds).sort()).toEqual(['intero', 'piedi'])
    for (const p of generateOutfits(w, { style: 'casual', season: 'caldo' }, { pinned: [w[0]!.id], count: 20 }).proposals) expect(p.garmentIds).not.toContain(dress.id)
  })
  it('reports top and bottom as missing only when there is no dress either', () => {
    const r = generateOutfits([g('sopra_base', '#f5f5f5'), g('piedi', '#f5f5f5')], { style: 'casual', season: 'caldo' }, {})
    expect(r.missing).toEqual(['sotto'])
  })
  it('fills a minimal outfit from casual garments when there is nothing minimal', () => {
    const w = basics().map(x => ({ ...x, styles: ['streetwear', 'casual'] as Style[] }))
    const r = generateOutfits(w, { style: 'minimal', season: 'mezza' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals.length).toBeGreaterThan(0)
  })
  it('leaves out garments whose styles are far from the chosen one', () => {
    const w = basics().map(x => ({ ...x, styles: ['streetwear'] as Style[] }))
    expect(generateOutfits(w, { style: 'minimal', season: 'mezza' }, {}).missing).toEqual(['sopra_base', 'sotto', 'piedi'])
  })
  it('never puts garments of styles that do not meet in one outfit', () => {
    const sportTop = g('sopra_base', '#f5f5f5', { styles: ['sport'] })
    const w = [sportTop, g('sopra_base', '#1f2a44', { styles: ['casual'] }), g('sotto', '#345078', { styles: ['minimal'] }), g('sotto', '#d2b48c', { styles: ['casual'] }), g('piedi', '#5c4033', { styles: ['casual'] })]
    const minimalBottom = w[2]!
    for (const p of generateOutfits(w, { style: 'casual', season: 'mezza' }, { count: 20 }).proposals) {
      expect(p.garmentIds.includes(sportTop.id) && p.garmentIds.includes(minimalBottom.id)).toBe(false)
    }
  })
  it('prefers the chosen style when the colours are equally good', () => {
    // Ids chosen so that, on a tie, the casual top would sort first.
    const street = g('sopra_base', '#f5f5f5', { id: 'z-street', styles: ['streetwear'] })
    const w = [g('sopra_base', '#f5f5f5', { id: 'a-casual', styles: ['casual'] }), street, g('sotto', '#111111', { styles: ['streetwear'] }), g('piedi', '#808080', { styles: ['streetwear'] })]
    expect(generateOutfits(w, { style: 'streetwear', season: 'mezza' }, {}).proposals[0]!.garmentIds).toContain(street.id)
  })
  it('never uses an avoided garment', () => {
    const w = basics()
    for (const p of generateOutfits(w, { style: 'casual', season: 'mezza' }, { avoid: [w[0]!.id], count: 20 }).proposals) expect(p.garmentIds).not.toContain(w[0]!.id)
  })
  it('passes the season to the colour score: light first in the heat, dark first in the cold', () => {
    const w = [g('sopra_base', '#f5f5f5', { id: 'light-top' }), g('sopra_base', '#111111', { id: 'dark-top' }), g('sotto', '#d2b48c', { id: 'light-bottom' }), g('sotto', '#1f2a44', { id: 'dark-bottom' }), g('piedi', '#808080'), g('capospalla', '#3a3a3a')]
    expect(generateOutfits(w, { style: 'casual', season: 'caldo' }, {}).proposals[0]!.garmentIds).toContain('light-top')
    expect(generateOutfits(w, { style: 'casual', season: 'freddo' }, {}).proposals[0]!.garmentIds).toContain('dark-top')
  })
  describe('changing one garment (keep + swapSlot)', () => {
    const casual = (slot: Slot, hex: string, id: string, styles: Style[] = ['casual']) => g(slot, hex, { id, styles })
    it('checks the replacement against the kept garments: Sport never next to Elegante', () => {
      const w = [casual('sopra_base', '#f5f5f5', 'top'), casual('sopra_base', '#808080', 'sport-top', ['sport']), casual('sopra_base', '#1f2a44', 'top2'),
        casual('sotto', '#111111', 'bottom'), casual('piedi', '#5c4033', 'moc', ['elegante', 'minimal'])]
      const r = generateOutfits(w, { style: 'casual', season: 'mezza' }, { keep: ['bottom', 'moc'], avoid: ['top'], swapSlot: 'sopra_base', count: 10 })
      expect(r.proposals.map(p => p.garmentIds.find(id => id.includes('top')))).toEqual(['top2'])
    })
    it('changes only that garment: no layer or coat is added', () => {
      const w = [...basics(), g('sopra_strato', '#808080'), g('capospalla', '#111111')]
      const [top, , , bottom, , shoes] = w
      const r = generateOutfits(w, { style: 'casual', season: 'mezza' }, { keep: [bottom!.id, shoes!.id], avoid: [top!.id], swapSlot: 'sopra_base', count: 10 })
      for (const p of r.proposals) expect(p.garmentIds).toHaveLength(3)
    })
    it('swaps a dress for another dress, not for a top and a bottom', () => {
      const d1 = g('intero', '#1f2a44', { id: 'd1' }), d2 = g('intero', '#808080', { id: 'd2' })
      const w = [...basics(), d1, d2]
      const shoes = w[5]!
      const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, { keep: [shoes.id], avoid: ['d1'], swapSlot: 'intero', count: 10 })
      expect(r.proposals.map(p => [...p.garmentIds].sort())).toEqual([[shoes.id, 'd2'].sort()])
    })
    it('replaces a pinned or accessory garment too: avoid wins over a pin', () => {
      const a1 = g('accessori', '#111111', { id: 'a1' }), a2 = g('accessori', '#808080', { id: 'a2' })
      const w = [...basics(), a1, a2]
      const [top, , , bottom, , shoes] = w
      const r = generateOutfits(w, { style: 'casual', season: 'caldo' }, { pinned: ['a1'], keep: [top!.id, bottom!.id, shoes!.id], avoid: ['a1'], swapSlot: 'accessori' })
      expect(r.proposals.map(p => p.garmentIds.filter(id => id.startsWith('a')))).toEqual([['a2']])
    })
  })
  it('rewards the share of garments in the chosen style, not their number', () => {
    const street = (slot: Slot, hex: string) => g(slot, hex, { styles: ['streetwear'] })
    const w = [street('sopra_base', '#f5f5f5'), street('sotto', '#111111'), street('piedi', '#808080'), street('sopra_strato', '#808080')]
    const r = generateOutfits(w, { style: 'streetwear', season: 'mezza' }, { count: 2 })
    const bonus = (p: { garmentIds: string[], score: number }) => p.score - scoreOutfit(p.garmentIds.map(id => w.find(x => x.id === id)!), { season: 'mezza', pinned: new Set() })
    expect(r.proposals).toHaveLength(2)
    expect(bonus(r.proposals[0]!)).toBeCloseTo(bonus(r.proposals[1]!), 5)
  })
  it('in the cold, a summer top is fine under a sweater, never on its own', () => {
    const summer: Season[] = ['caldo', 'mezza']
    const w = [g('sopra_base', '#f5f5f5', { id: 'tee', seasons: summer }), g('sotto', '#111111'), g('piedi', '#808080'),
      g('capospalla', '#1f2a44'), g('sopra_strato', '#808080', { id: 'sweater' })]
    const r = generateOutfits(w, { style: 'casual', season: 'freddo' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(p.garmentIds).toContain('sweater')
  })
  it('in the cold, a summer top with no sweater to cover it still counts as missing', () => {
    const w = [g('sopra_base', '#f5f5f5', { seasons: ['caldo'] }), g('sotto', '#111111'), g('piedi', '#808080'), g('capospalla', '#1f2a44')]
    expect(generateOutfits(w, { style: 'casual', season: 'freddo' }, {}).missing).toEqual(['sopra_base'])
  })
})
