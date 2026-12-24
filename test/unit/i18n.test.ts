import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import en from '../../i18n/locales/en.json'
import it_ from '../../i18n/locales/it.json'
import { apiError, errorText } from '../../app/utils/api'
import { labelsFor } from '../../app/composables/useLabels'
import { COLOR_FAMILIES } from '../../shared/color'
import { CATALOGUE, GENDER_SETTINGS, SEASONS, SECTIONS, SLOTS, STYLES } from '../../shared/domain'
import { ERROR_CODES } from '../../shared/errors'
import { OWN_PALETTES } from '../../shared/outfit/palettes'

type Tree = { [k: string]: string | Tree }
const keys = (o: Tree, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => typeof v === 'string' ? [prefix + k] : keys(v, `${prefix}${k}.`))
const lookup = (o: Tree, key: string) => key.split('.').reduce<Tree | string | undefined>((x, k) => (x as Tree | undefined)?.[k], o)

function i18n(locale: 'it' | 'en') {
  const { global } = createI18n({ legacy: false, locale, fallbackLocale: 'it', messages: { it: it_, en }, missingWarn: false, fallbackWarn: false })
  return global
}

describe('locale files', () => {
  it('have exactly the same keys', () => {
    expect(keys(en).sort()).toEqual(keys(it_).sort())
  })

  it('name every id the app translates', () => {
    const needed = [
      ...SLOTS.flatMap(s => [`slots.${s}`, `needs.${s}`]), ...STYLES.map(s => `styles.${s}`), ...SEASONS.map(s => `seasons.${s}`),
      ...SECTIONS.map(s => `sections.${s}`), ...GENDER_SETTINGS.map(g => `genders.${g}`), ...COLOR_FAMILIES.map(f => `families.${f}`),
      ...CATALOGUE.map(c => `categories.${c.id}`), ...OWN_PALETTES.map(p => `palettes.${p.name}`), ...ERROR_CODES.map(c => `errors.${c}`)
    ]
    for (const locale of [it_, en]) expect(needed.filter(k => typeof lookup(locale, k) !== 'string')).toEqual([])
  })

  it('keep the built-in categories in Italian as the database has them', () => {
    for (const c of CATALOGUE) expect(lookup(it_, `categories.${c.id}`)).toBe(c.label)
  })

  it('compile in vue-i18n, with plurals where the count changes the words', () => {
    for (const locale of ['it', 'en'] as const) {
      const { t } = i18n(locale)
      for (const k of keys(it_)) expect(t(k, { n: 2 }), `${locale} ${k}`).not.toBe('')
    }
    const italian = i18n('it').t, english = i18n('en').t
    expect([italian('purchases.outfits', 1), italian('purchases.outfits', 3)]).toEqual(['1 outfit', '3 outfit'])
    expect([english('purchases.outfits', 1), english('purchases.outfits', 3)]).toEqual(['1 outfit', '3 outfits'])
    expect(italian('occasion.missing', { style: 'Casual', season: 'Caldo', needs: 'delle scarpe' }, 2)).toBe('Per Casual · Caldo ti mancano delle scarpe.')
  })
})

describe('server error codes', () => {
  const failure = (message: string, data: object = {}) => ({ data: { statusCode: 422, message, data } })

  it('are shown in the active language', () => {
    expect(apiError(failure('garmentNotFound'), i18n('it').t, 'x').message).toBe('Capo non trovato')
    expect(apiError(failure('garmentNotFound'), i18n('en').t, 'x').message).toBe('Garment not found')
  })

  it('fill their params', () => {
    expect(apiError(failure('fileTooLarge', { params: { max: 25 } }), i18n('it').t, 'x').message).toBe('File troppo grande (max 25 MB)')
  })

  it('word field errors, and leave any other field text as it is', () => {
    const e = failure('missingData', { fields: { seasons: 'seasonRequired', name: 'Too big' } })
    expect(apiError(e, i18n('it').t, 'x')).toEqual({ message: 'Dati mancanti', fields: { seasons: 'Scegli almeno una stagione', name: 'Too big' } })
  })

  it('fall back when the server sent no code of ours', () => {
    expect(apiError(failure('Page not found: /api/x'), i18n('it').t, 'Non riuscito').message).toBe('Non riuscito')
    expect(apiError(new Error('fetch failed'), i18n('it').t, 'Non riuscito').message).toBe('Non riuscito')
  })

  it('word a failed cutout, and show an error stored before codes as it is', () => {
    expect(errorText(i18n('en').t, 'cutoutFailed')).toBe('Cutout did not work')
    expect(errorText(i18n('en').t, 'Scontorno non riuscito')).toBe('Scontorno non riuscito')
  })
})

describe('outfit rule captions', () => {
  const it_labels = labelsFor(i18n('it').t, () => 'it')
  const en_labels = labelsFor(i18n('en').t, () => 'en')
  const wada = { name: 'Wada n. 12', colors: [], own: false }

  it('say the Italian rules as before', () => {
    expect(it_labels.rule({ rule: 'neutrals', colours: [], palette: null })).toBe('Solo neutri')
    expect(it_labels.rule({ rule: 'oneAccent', colours: ['red'], palette: null })).toBe('Neutri e un accento rosso')
    expect(it_labels.rule({ rule: 'complementary', colours: ['blue', 'orange'], palette: null })).toBe('Complementari: blu e arancione')
    expect(it_labels.rule({ rule: 'triad', colours: ['red', 'navy', 'green'], palette: null })).toBe('Triade: rosso, blu scuro e verde')
    expect(it_labels.rule({ rule: 'toneOnTone', colours: ['light_blue'], palette: wada })).toBe('Tono su tono azzurro · Wada n. 12')
    expect(it_labels.rule({ rule: 'own', colours: [], palette: OWN_PALETTES[1]! })).toBe('Abbinamento tuo: grigio chiaro, bianco sporco e rosso scuro')
  })

  it('say them in English', () => {
    expect(en_labels.rule({ rule: 'darkAccent', colours: ['blue'], palette: null })).toBe('Dark with a blue accent')
    expect(en_labels.rule({ rule: 'own', colours: [], palette: OWN_PALETTES[0]! })).toBe('Your combination: camo, black and pink')
  })

  it('translate built-in categories by id and keep the owner\'s own', () => {
    expect(en_labels.typeName({ typeId: 'jeans', typeLabel: 'Jeans' })).toBe('Jeans')
    expect(en_labels.typeName({ typeId: 'sweaters-cardigans', typeLabel: 'Maglioni e cardigan' })).toBe('Jumpers and cardigans')
    expect(en_labels.typeName({ typeId: 'c0ffee00', typeLabel: 'Scarpe da trekking' })).toBe('Scarpe da trekking')
    expect(it_labels.percent(0.5)).toBe('50%')
  })
})
