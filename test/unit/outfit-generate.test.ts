import { outfitRule, scoreOutfit } from '../../shared/outfit/score'
import { describe, expect, it } from 'vitest'
import type { Style, Season, Slot } from '../../shared/domain'
import { generateOutfits, type OutfitGarment } from '../../shared/outfit/generate'

let n = 0
const g = (slot: Slot, hex: string, over: Partial<OutfitGarment> = {}): OutfitGarment => ({
  id: `${slot}-${n++}`, slot, typeId: `${slot}-x`, colors: [{ hex, weight: 1 }],
  styles: ['casual', 'minimal'] as Style[], seasons: ['hot', 'mild', 'cold'] as Season[], ...over
})
const basics = () => [
  g('top', '#f5f5f5'), g('top', '#1f2a44'), g('top', '#d62828'),
  g('bottom', '#345078'), g('bottom', '#d2b48c'),
  g('feet', '#f5f5f5'), g('feet', '#5c4033')
]
const slotsOf = (w: OutfitGarment[], ids: string[]) => ids.map(id => w.find(x => x.id === id)!.slot)

describe('generateOutfits', () => {
  it('never adds outerwear or layers when it is hot', () => {
    const w = [...basics(), g('outerwear', '#111111'), g('layer', '#808080')]
    const r = generateOutfits(w, { style: 'casual', season: 'hot' }, {})
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('outerwear')
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('layer')
  })

  it('requires outerwear in the cold and reports it when there is none', () => {
    const r = generateOutfits(basics(), { style: 'casual', season: 'cold' }, {})
    expect(r).toEqual({ proposals: [], missing: ['outerwear'] })
  })

  it('always includes outerwear in the cold when available', () => {
    const w = [...basics(), g('outerwear', '#111111')]
    const r = generateOutfits(w, { style: 'casual', season: 'cold' }, {})
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).toContain('outerwear')
  })

  it('needs a top in the heat', () => {
    const w = basics().filter(x => x.slot !== 'top')
    expect(generateOutfits([...w, g('layer', '#808080')], { style: 'casual', season: 'hot' }, {}).missing).toEqual(['top'])
  })

  it('lets a sweater or sweatshirt stand without a top in mild and cold weather', () => {
    const w = [...basics().filter(x => x.slot !== 'top'), g('layer', '#808080'), g('outerwear', '#111111')]
    for (const season of ['mild', 'cold'] as const) {
      const r = generateOutfits(w, { style: 'casual', season }, {})
      expect(r.proposals.length).toBeGreaterThan(0)
      for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).toContain('layer')
    }
  })

  it('offers looks without a top under the sweater even when tops are available', () => {
    const w = [...basics(), g('layer', '#808080'), g('outerwear', '#111111')]
    const r = generateOutfits(w, { style: 'casual', season: 'cold' }, { count: 20 })
    expect(r.proposals.some(p => !slotsOf(w, p.garmentIds).includes('top'))).toBe(true)
    for (const p of r.proposals) {
      const slots = slotsOf(w, p.garmentIds)
      expect(slots.includes('top') || slots.includes('layer')).toBe(true)
    }
  })

  it('keeps a look without a top when only the shoes are swapped', () => {
    const w = [...basics().filter(x => x.slot !== 'top'), g('top', '#f5f5f5'), g('layer', '#808080'), g('outerwear', '#111111')]
    const [layer, bottom, coat, shoes] = ['layer', 'bottom', 'outerwear', 'feet'].map(s => w.find(x => x.slot === s)!)
    const r = generateOutfits(w, { style: 'casual', season: 'cold' }, { keep: [layer!.id, bottom!.id, coat!.id], avoid: [shoes!.id], swapSlot: 'feet' })
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds)).not.toContain('top')
  })

  it('keeps a pinned garment even if it does not match the occasion', () => {
    const shoes = g('feet', '#111111', { styles: ['elegant'], seasons: ['cold'] })
    const r = generateOutfits([...basics(), shoes], { style: 'casual', season: 'hot' }, { pinned: [shoes.id] })
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(p.garmentIds).toContain(shoes.id)
  })

  it('only uses garments that match both style and season', () => {
    const winterOnly = g('top', '#ffffff', { seasons: ['cold'] })
    const r = generateOutfits([...basics(), winterOnly], { style: 'casual', season: 'hot' }, { count: 50 })
    for (const p of r.proposals) expect(p.garmentIds).not.toContain(winterOnly.id)
  })

  it('adds hats and accessories only when pinned', () => {
    const hat = g('head', '#111111')
    const r = generateOutfits([...basics(), hat], { style: 'casual', season: 'mild' }, { count: 50 })
    for (const p of r.proposals) expect(p.garmentIds).not.toContain(hat.id)
  })

  it('offers a blazer for elegant occasions even when it is hot', () => {
    const el = { styles: ['elegant'] as Style[] }
    const blazer = g('outerwear', '#1f2a44', { ...el, typeId: 'blazers' })
    const w = [g('top', '#f5f5f5', el), g('bottom', '#111111', el), g('feet', '#5c4033', el), blazer]
    for (const style of ['elegant', 'minimal'] as Style[]) {
      const r = generateOutfits(w, { style, season: 'hot' }, { blazerTypeIds: ['blazers'], count: 5 })
      expect(r.proposals.some(p => p.garmentIds.includes(blazer.id)), style).toBe(true)
    }
    expect(generateOutfits(w, { style: 'casual', season: 'hot' }, { blazerTypeIds: ['blazers'], count: 5 }).proposals.some(p => p.garmentIds.includes(blazer.id))).toBe(false)
  })

  it('returns different proposals when the previous ones are excluded', () => {
    const w = basics()
    const first = generateOutfits(w, { style: 'casual', season: 'mild' }, { count: 3 })
    const keys = first.proposals.map(p => [...p.garmentIds].sort().join(','))
    const second = generateOutfits(w, { style: 'casual', season: 'mild' }, { count: 3, exclude: keys })
    for (const p of second.proposals) expect(keys).not.toContain([...p.garmentIds].sort().join(','))
  })

  it('varies the garments across proposals instead of repeating the best one', () => {
    // All neutral: every combination scores the same, so variety must come from the selection.
    const w = [
      g('top', '#f5f5f5'), g('top', '#1f2a44'), g('top', '#808080'),
      g('bottom', '#111111'), g('bottom', '#d2b48c'), g('bottom', '#5c4033'),
      g('feet', '#f5f5f5'), g('feet', '#111111'), g('feet', '#5c4033')
    ]
    const r = generateOutfits(w, { style: 'casual', season: 'hot' }, { count: 3 })
    const tops = r.proposals.map(p => p.garmentIds.find(id => id.startsWith('top')))
    expect(new Set(tops).size).toBe(3)
  })

  it('puts the same shoes on at most two of five cards while other shoes are left', () => {
    // The owner's Timberland: leather boots win every tie, so without a cap they end up on most cards.
    const st = { styles: ['streetwear'] as Style[] }
    const boots = g('feet', '#86561f', { ...st, typeId: 'boots' })
    const w = [
      g('top', '#f5f5f5', st), g('top', '#111111', st), g('top', '#808080', st),
      g('bottom', '#1f2a44', { ...st, typeId: 'jeans' }), g('bottom', '#111111', st), g('bottom', '#8fa8c8', { ...st, typeId: 'jeans' }),
      boots, g('feet', '#f5f5f5', { ...st, typeId: 'sneakers' }), g('feet', '#c3b9b0', { ...st, typeId: 'sneakers' })
    ]
    // A clear edge for the boots, as a liked colour pair gives them: every card would want them.
    const taste = { pairs: [{ a: 'brown', b: 'black', kind: 'always' }, { a: 'brown', b: 'white', kind: 'always' }, { a: 'brown', b: 'grey', kind: 'always' }] } as const
    const r = generateOutfits(w, { style: 'streetwear', season: 'mild' }, { count: 5, taste: { pairs: [...taste.pairs] } })
    expect(r.proposals.filter(p => p.garmentIds.includes(boots.id)).length).toBeLessThanOrEqual(2)
  })

  it('keeps a pinned garment on every card despite the cap', () => {
    const w = basics()
    const pin = w.find(x => x.slot === 'feet')!
    const r = generateOutfits(w, { style: 'casual', season: 'mild' }, { count: 5, pinned: [pin.id] })
    for (const p of r.proposals) expect(p.garmentIds).toContain(pin.id)
  })

  it('spreads the jackets across the cards and lets a tee hidden under two layers repeat', () => {
    // The owner's cold wardrobe, by dominant colour: the same jacket came up on 3 of 5 cards.
    const half = (a: string, b: string) => ({ colors: [{ hex: a, weight: 0.5 }, { hex: b, weight: 0.5 }] })
    const summer = { seasons: ['mild', 'hot'] as Season[] }
    const whiteTee = g('top', '#ffffff', { ...summer, typeId: 't-shirts-tops', ...half('#2e2e2e', '#ffffff') })
    const jackets = [g('outerwear', '#1e1a19'), g('outerwear', '#1b1b1c'), g('outerwear', '#303030')]
    const w = [
      whiteTee, g('top', '#0b0a0b', summer),
      g('layer', '#161616'), g('layer', '#131215'), g('layer', '#383431'), g('layer', '#692f38'), g('layer', '#480216'),
      g('layer', '#3c3833'), g('layer', '#efe1c6', half('#efe1c6', '#f4c0ca')),
      ...jackets,
      g('bottom', '#151515'), g('bottom', '#1a1a16'), g('bottom', '#0d1d4f', { typeId: 'jeans' }), g('bottom', '#252b32', { typeId: 'jeans' }),
      g('feet', '#86561f'), g('feet', '#c3b9b0'), g('feet', '#363737')
    ]
    const r = generateOutfits(w, { style: 'casual', season: 'cold' }, {})
    const uses = (id: string) => r.proposals.filter(p => p.garmentIds.includes(id)).length
    expect(r.proposals.length).toBe(5)
    for (const j of jackets) expect(uses(j.id)).toBeLessThanOrEqual(2)
    // In the cold a sweater may go without a top; when one shows, it is the best tee, hidden enough to repeat.
    const withTop = r.proposals.filter(p => p.garmentIds.some(id => w.find(x => x.id === id)!.slot === 'top'))
    for (const p of withTop) expect(p.garmentIds).toContain(whiteTee.id)
  })

  it('prefers leather shoes or boots to sneakers under casual and streetwear looks', () => {
    // 10 of the owner's 11 liked looks end in black leather shoes, loafers or boots.
    const st = { styles: ['streetwear', 'casual'] as Style[] }
    const sneakers = g('feet', '#151515', { ...st, typeId: 'sneakers' }) // first, so it would win a tie
    const boots = g('feet', '#151515', { ...st, typeId: 'boots' })
    const w = [g('top', '#f5f5f5', st), g('bottom', '#8fa8c8', { ...st, typeId: 'jeans' }), sneakers, boots]
    for (const style of ['streetwear', 'casual'] as const) {
      expect(generateOutfits(w, { style, season: 'mild' }, {}).proposals[0]!.garmentIds).toContain(boots.id)
    }
  })

  it('drops the leather shoe preference when the owner turns it off', () => {
    const st = { styles: ['streetwear'] as Style[] }
    const sneakers = g('feet', '#151515', { ...st, typeId: 'sneakers' })
    const boots = g('feet', '#151515', { ...st, typeId: 'boots' })
    const w = [g('top', '#f5f5f5', st), g('bottom', '#8fa8c8', { ...st, typeId: 'jeans' }), sneakers, boots]
    const scores = generateOutfits(w, { style: 'streetwear', season: 'mild' }, { taste: { rulesOff: ['leatherShoes'] } }).proposals.map(p => p.score)
    expect(scores[0]).toBe(scores[1])
  })

  it('is deterministic for a given seed', () => {
    const w = basics()
    const a = generateOutfits(w, { style: 'casual', season: 'mild' }, { seed: 7 })
    expect(generateOutfits(w, { style: 'casual', season: 'mild' }, { seed: 7 })).toEqual(a)
  })

  it('reports all required slots when the wardrobe is empty', () => {
    expect(generateOutfits([], { style: 'casual', season: 'mild' }, {})).toEqual({ proposals: [], missing: ['top', 'bottom', 'feet'] })
  })

  it('handles a large wardrobe quickly and returns sorted unique proposals', () => {
    const hues = ['#f5f5f5', '#1f2a44', '#d62828', '#228b22', '#808080', '#d2b48c', '#111111', '#96bee1']
    const w = [
      ...Array.from({ length: 40 }, (_, i) => g('top', hues[i % 8]!)),
      ...Array.from({ length: 30 }, (_, i) => g('bottom', hues[(i + 3) % 8]!)),
      ...Array.from({ length: 20 }, (_, i) => g('feet', hues[(i + 5) % 8]!))
    ]
    const t = performance.now()
    const r = generateOutfits(w, { style: 'casual', season: 'hot' }, { seed: 1 })
    expect(performance.now() - t).toBeLessThan(2000) // catches a combinatorial blow-up; shared CI runners are ~3x slower than a desktop
    expect(r.proposals).toHaveLength(5)
    expect(new Set(r.proposals.map(p => p.garmentIds.join())).size).toBe(5)
    const scores = r.proposals.map(p => p.score)
    expect([...scores].sort((a, b) => b - a)).toEqual(scores)
  })
  it('proposes dresses with shoes when there are no tops and bottoms', () => {
    const w = [g('dress', '#1f2a44'), g('dress', '#d62828'), g('feet', '#f5f5f5')]
    const r = generateOutfits(w, { style: 'casual', season: 'hot' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals).toHaveLength(2)
    for (const p of r.proposals) expect(slotsOf(w, p.garmentIds).sort()).toEqual(['dress', 'feet'])
  })
  it('mixes dresses and top-plus-bottom outfits, never both at once', () => {
    const w = [...basics(), g('dress', '#1f2a44')]
    const r = generateOutfits(w, { style: 'casual', season: 'hot' }, { count: 20 })
    const kinds = r.proposals.map(p => slotsOf(w, p.garmentIds))
    expect(kinds.some(k => k.includes('dress'))).toBe(true)
    expect(kinds.some(k => k.includes('top'))).toBe(true)
    for (const k of kinds) expect(k.includes('dress') && (k.includes('top') || k.includes('bottom'))).toBe(false)
  })
  it('builds around a pinned dress, and leaves dresses out around a pinned top', () => {
    const w = [...basics(), g('dress', '#1f2a44')]
    const dress = w.at(-1)!
    for (const p of generateOutfits(w, { style: 'casual', season: 'hot' }, { pinned: [dress.id] }).proposals) expect(slotsOf(w, p.garmentIds).sort()).toEqual(['dress', 'feet'])
    for (const p of generateOutfits(w, { style: 'casual', season: 'hot' }, { pinned: [w[0]!.id], count: 20 }).proposals) expect(p.garmentIds).not.toContain(dress.id)
  })
  it('reports top and bottom as missing only when there is no dress either', () => {
    const r = generateOutfits([g('top', '#f5f5f5'), g('feet', '#f5f5f5')], { style: 'casual', season: 'hot' }, {})
    expect(r.missing).toEqual(['bottom'])
  })
  it('fills a minimal outfit from casual garments when there is nothing minimal', () => {
    const w = basics().map(x => ({ ...x, styles: ['streetwear', 'casual'] as Style[] }))
    const r = generateOutfits(w, { style: 'minimal', season: 'mild' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals.length).toBeGreaterThan(0)
  })
  it('leaves out garments whose styles are far from the chosen one', () => {
    const w = basics().map(x => ({ ...x, styles: ['streetwear'] as Style[] }))
    expect(generateOutfits(w, { style: 'minimal', season: 'mild' }, {}).missing).toEqual(['top', 'bottom', 'feet'])
  })
  it('never puts garments of styles that do not meet in one outfit', () => {
    const sportTop = g('top', '#f5f5f5', { styles: ['sport'] })
    const w = [sportTop, g('top', '#1f2a44', { styles: ['casual'] }), g('bottom', '#345078', { styles: ['minimal'] }), g('bottom', '#d2b48c', { styles: ['casual'] }), g('feet', '#5c4033', { styles: ['casual'] })]
    const minimalBottom = w[2]!
    for (const p of generateOutfits(w, { style: 'casual', season: 'mild' }, { count: 20 }).proposals) {
      expect(p.garmentIds.includes(sportTop.id) && p.garmentIds.includes(minimalBottom.id)).toBe(false)
    }
  })
  it('prefers the chosen style when the colours are equally good', () => {
    // Ids chosen so that, on a tie, the casual top would sort first.
    const street = g('top', '#f5f5f5', { id: 'z-street', styles: ['streetwear'] })
    const w = [g('top', '#f5f5f5', { id: 'a-casual', styles: ['casual'] }), street, g('bottom', '#111111', { styles: ['streetwear'] }), g('feet', '#808080', { styles: ['streetwear'] })]
    expect(generateOutfits(w, { style: 'streetwear', season: 'mild' }, {}).proposals[0]!.garmentIds).toContain(street.id)
  })
  it('never uses an avoided garment', () => {
    const w = basics()
    for (const p of generateOutfits(w, { style: 'casual', season: 'mild' }, { avoid: [w[0]!.id], count: 20 }).proposals) expect(p.garmentIds).not.toContain(w[0]!.id)
  })
  it('passes the season to the colour score: light first in the heat, dark first in the cold', () => {
    const w = [g('top', '#f5f5f5', { id: 'light-top' }), g('top', '#111111', { id: 'dark-top' }), g('bottom', '#d2b48c', { id: 'light-bottom' }), g('bottom', '#1f2a44', { id: 'dark-bottom' }), g('feet', '#808080'), g('outerwear', '#3a3a3a')]
    expect(generateOutfits(w, { style: 'casual', season: 'hot' }, {}).proposals[0]!.garmentIds).toContain('light-top')
    expect(generateOutfits(w, { style: 'casual', season: 'cold' }, {}).proposals[0]!.garmentIds).toContain('dark-top')
  })
  describe('changing one garment (keep + swapSlot)', () => {
    const casual = (slot: Slot, hex: string, id: string, styles: Style[] = ['casual']) => g(slot, hex, { id, styles })
    it('checks the replacement against the kept garments: Sport never next to Elegante', () => {
      const w = [casual('top', '#f5f5f5', 'top'), casual('top', '#808080', 'sport-top', ['sport']), casual('top', '#1f2a44', 'top2'),
        casual('bottom', '#111111', 'bottom'), casual('feet', '#5c4033', 'moc', ['elegant', 'minimal'])]
      const r = generateOutfits(w, { style: 'casual', season: 'mild' }, { keep: ['bottom', 'moc'], avoid: ['top'], swapSlot: 'top', count: 10 })
      expect(r.proposals.map(p => p.garmentIds.find(id => id.includes('top')))).toEqual(['top2'])
    })
    it('changes only that garment: no layer or coat is added', () => {
      const w = [...basics(), g('layer', '#808080'), g('outerwear', '#111111')]
      const [top, , , bottom, , shoes] = w
      const r = generateOutfits(w, { style: 'casual', season: 'mild' }, { keep: [bottom!.id, shoes!.id], avoid: [top!.id], swapSlot: 'top', count: 10 })
      for (const p of r.proposals) expect(p.garmentIds).toHaveLength(3)
    })
    it('swaps a dress for another dress, not for a top and a bottom', () => {
      const d1 = g('dress', '#1f2a44', { id: 'd1' }), d2 = g('dress', '#808080', { id: 'd2' })
      const w = [...basics(), d1, d2]
      const shoes = w[5]!
      const r = generateOutfits(w, { style: 'casual', season: 'hot' }, { keep: [shoes.id], avoid: ['d1'], swapSlot: 'dress', count: 10 })
      expect(r.proposals.map(p => [...p.garmentIds].sort())).toEqual([[shoes.id, 'd2'].sort()])
    })
    it('replaces a pinned or accessory garment too: avoid wins over a pin', () => {
      const a1 = g('accessories', '#111111', { id: 'a1' }), a2 = g('accessories', '#808080', { id: 'a2' })
      const w = [...basics(), a1, a2]
      const [top, , , bottom, , shoes] = w
      const r = generateOutfits(w, { style: 'casual', season: 'hot' }, { pinned: ['a1'], keep: [top!.id, bottom!.id, shoes!.id], avoid: ['a1'], swapSlot: 'accessories' })
      expect(r.proposals.map(p => p.garmentIds.filter(id => id.startsWith('a')))).toEqual([['a2']])
    })
  })
  it('rewards the share of garments in the chosen style, not their number', () => {
    const street = (slot: Slot, hex: string) => g(slot, hex, { styles: ['streetwear'] })
    const w = [street('top', '#f5f5f5'), street('bottom', '#111111'), street('feet', '#808080'), street('layer', '#808080')]
    const r = generateOutfits(w, { style: 'streetwear', season: 'mild' }, { count: 2 })
    const bonus = (p: { garmentIds: string[], score: number }) => p.score - scoreOutfit(p.garmentIds.map(id => w.find(x => x.id === id)!), { season: 'mild', pinned: new Set() })
    expect(r.proposals).toHaveLength(2)
    expect(bonus(r.proposals[0]!)).toBeCloseTo(bonus(r.proposals[1]!), 5)
  })
  it('in the cold, a summer top is fine under a sweater, never on its own', () => {
    const summer: Season[] = ['hot', 'mild']
    const w = [g('top', '#f5f5f5', { id: 'tee', seasons: summer }), g('bottom', '#111111'), g('feet', '#808080'),
      g('outerwear', '#1f2a44'), g('layer', '#808080', { id: 'sweater' })]
    const r = generateOutfits(w, { style: 'casual', season: 'cold' }, {})
    expect(r.missing).toEqual([])
    expect(r.proposals.length).toBeGreaterThan(0)
    for (const p of r.proposals) expect(p.garmentIds).toContain('sweater')
  })
  it('in the cold, a summer top with no sweater to cover it still counts as missing', () => {
    const w = [g('top', '#f5f5f5', { seasons: ['hot'] }), g('bottom', '#111111'), g('feet', '#808080'), g('outerwear', '#1f2a44')]
    expect(generateOutfits(w, { style: 'casual', season: 'cold' }, {}).missing).toEqual(['top'])
  })

  it('shows the same colour combination on at most two proposals', () => {
    // Many ways to wear the owner's "grigio chiaro, bianco sporco e rosso scuro", and plenty of others.
    const w = [
      g('top', '#f5f3ef'), g('top', '#f3f1ec'), g('top', '#111111'), g('top', '#1f2a44'),
      g('bottom', '#b4b5b2'), g('bottom', '#b1b3af'), g('bottom', '#345078'), g('bottom', '#d2b48c'),
      g('outerwear', '#832026'), g('outerwear', '#7f1f26'), g('outerwear', '#111111'),
      g('feet', '#f5f5f5'), g('feet', '#111111')
    ]
    const r = generateOutfits(w, { style: 'casual', season: 'cold' }, {})
    const own = r.proposals.filter(p => outfitRule(p.garmentIds.map(id => w.find(x => x.id === id)!)).rule === 'own')
    expect(r.proposals.length).toBe(5)
    expect(own.length).toBeGreaterThan(0)
    expect(own.length).toBeLessThanOrEqual(2)
  })
})

