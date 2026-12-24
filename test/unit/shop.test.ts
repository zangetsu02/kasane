import { describe, expect, it } from 'vitest'
import { bestImageUrl, extractProduct, guessTypeId, stripBrand, suggestedIndex, type PageData } from '../../server/utils/shop'
import { CATALOGUE } from '../../shared/domain'

const zara: PageData = {
  url: 'https://www.zara.com/it/it/camicia-a-quadri-effetto-sovrapposizione-p07200308.html',
  title: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE - Verde | ZARA Italia / Italy', ogTitle: null, ogImage: null, gallery: [],
  ldJson: [{ '@type': 'Product', name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA', image: [
    'https://static.zara.net/a/07200308500-a1/07200308500-a1.jpg?w=560',
    'https://static.zara.net/a/07200308500-p/07200308500-p.jpg?w=560',
    'https://static.zara.net/a/07200308500-a1/07200308500-a1.jpg?w=560'] }]
}

describe('extractProduct', () => {
  it('adds the gallery photos that sit next to the product photo, leaving out other products', () => {
    const dir = 'https://images.asos-media.com/products/jj-rebel-camicia-elegante-blu-chiaro/'
    const asos = { ...zara, url: 'https://www.asos.com/it/prd/208985714', ldJson: [{ '@type': 'Product', name: 'Camicia', image: dir + '208985714-1-cashmereeblue' }],
      gallery: [dir + '208985714-1-cashmereeblue?$n_640w$', dir + '208985714-2?$n_640w$', dir + '208985714-4', 'https://images.asos-media.com/products/jj-rebel-smart-shirt-in-white/207150537-1-white'] }
    expect(extractProduct(asos)!.images).toEqual([dir + '208985714-1-cashmereeblue', dir + '208985714-2?$n_640w$', dir + '208985714-4'])
  })
  it('leaves out gallery photos of other products kept in the same flat folder', () => {
    const dir = 'https://cdn.shopify.com/s/files/1/0123/files/'
    const shop = { ...zara, url: 'https://shop.example.com/p/x', ldJson: [{ '@type': 'Product', name: 'Camicia', image: dir + 'camicia-blu-1.jpg' }],
      gallery: [dir + 'maglione-rosso.jpg', dir + 'scarpe-nere.jpg'] }
    expect(extractProduct(shop)!.images).toEqual([dir + 'camicia-blu-1.jpg'])
  })
  it('reads a Zara product and dedupes photos', () => {
    expect(extractProduct(zara)).toEqual({ name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA', images: [
      'https://static.zara.net/a/07200308500-a1/07200308500-a1.jpg?w=560', 'https://static.zara.net/a/07200308500-p/07200308500-p.jpg?w=560'] })
  })
  it('reads brand objects, image objects and @graph', () => {
    expect(extractProduct({ ...zara, ldJson: [{ '@graph': [{ '@type': 'WebPage' }, { '@type': ['Product'], name: 'Camicia', brand: { name: 'JJ Rebel' }, image: { url: '/img/1.jpg' } }] }] }))
      .toEqual({ name: 'Camicia', brand: 'JJ Rebel', images: ['https://www.zara.com/img/1.jpg'] })
  })
  it('falls back to open graph', () => {
    expect(extractProduct({ ...zara, ldJson: [], ogTitle: 'JJ Rebel - Camicia elegante blu chiaro | ASOS', ogImage: 'https://images.asos-media.com/products/x/208985714-1' }))
      .toEqual({ name: 'JJ Rebel - Camicia elegante blu chiaro | ASOS', brand: null, images: ['https://images.asos-media.com/products/x/208985714-1'] })
  })
  it('returns null without a name or an image', () => {
    expect(extractProduct({ ...zara, ldJson: [{ '@type': 'Product', name: 'X' }] })).toBeNull()
  })
  it('keeps at most 8 photos', () => {
    expect(extractProduct({ ...zara, ldJson: [{ '@type': 'Product', name: 'X', image: Array.from({ length: 12 }, (_, i) => `https://a.b/${i}.jpg`) }] })!.images).toHaveLength(8)
  })
})

describe('shop helpers', () => {
  it('strips a leading brand and caps at 80 chars', () => {
    expect(stripBrand('JJ Rebel - Camicia elegante blu chiaro', 'JJ Rebel')).toBe('Camicia elegante blu chiaro')
    expect(stripBrand('x'.repeat(120), null)).toHaveLength(80)
  })
  it('asks for large images', () => {
    expect(bestImageUrl('https://static.zara.net/a/p.jpg?ts=1&w=560')).toBe('https://static.zara.net/a/p.jpg?ts=1&w=1920')
    expect(bestImageUrl('https://img01.ztat.net/a/b.jpg?imwidth=200&filter=packshot')).toBe('https://img01.ztat.net/a/b.jpg?imwidth=1800&filter=packshot')
    expect(bestImageUrl('https://images.asos-media.com/products/x/208985714-1-cashmereeblue')).toBe('https://images.asos-media.com/products/x/208985714-1-cashmereeblue?wid=1400')
  })
  it('suggests the garment-only photo', () => {
    expect(suggestedIndex(extractProduct(zara)!.images)).toBe(1)
    expect(suggestedIndex(['https://img01.ztat.net/a.jpg?imwidth=200', 'https://img01.ztat.net/b.jpg?imwidth=200&filter=packshot'])).toBe(1)
    expect(suggestedIndex(['https://images.asos-media.com/p/1'])).toBe(0)
  })
  it('guesses the shop category from the name', () => {
    const types = CATALOGUE
    const cases: [string, string | null][] = [
      ['CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', 'camicie'],
      ['GEL-NYC UNISEX - Sneakers basse - white/feather grey', 'sneakers'],
      ['Vestito midi in raso', 'vestiti'],
      ['Gonna a pieghe', 'gonne'],
      ['Felpa con cappuccio oversize', 'felpe'],
      ['Décolleté in pelle', 'scarpe-tacco'],
      ['Bershka bomber in misto lana nero', 'giacche'],
      ['Timberland PREMIUM 6-INCH BOOT', 'stivali'],
      ['Cloud Stepper Sweatpants', 'tute-sport'],
      ['Pantaloni ampi neri a pieghe', 'pantaloni'],
      ['Tuta intera in denim', 'tute-intere'],
      ['Abito in lana slim fit', null], // a men's suit, not a dress
      ['Profumo 50 ml', null]
    ]
    for (const [name, id] of cases) expect(guessTypeId(name, types), name).toBe(id)
  })
})
