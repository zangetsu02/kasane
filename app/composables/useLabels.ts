import { CATALOGUE } from '~~/shared/domain'
import type { ColorFamily } from '~~/shared/color'
import type { OutfitRule } from '~~/shared/outfit/score'

const BUILTIN = new Set(CATALOGUE.map(c => c.id))

/** Words, in the owner's language, for what the server and the outfit rules give as ids. */
export function useLabels() {
  const { t, locale } = useI18n()
  // Built-in categories are translated by id; the owner's own keep the label they typed.
  const category = (id: string | null | undefined, label: string | null | undefined) => id && BUILTIN.has(id) ? t(`categories.${id}`) : label ?? null
  const typeName = (g: { typeId: string | null, typeLabel: string | null }) => category(g.typeId, g.typeLabel)
  // The owner's combinations have a generic name to translate; Sanzo Wada's are numbered, a proper name.
  const palette = (name: string) => name.startsWith('Wada') ? name : t(`palettes.${name}`)
  const list = (items: string[]) => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(items)
  const colour = (f: ColorFamily) => t(`families.${f}`).toLocaleLowerCase(locale.value)
  const percent = (v: number) => new Intl.NumberFormat(locale.value, { style: 'percent' }).format(v)
  function rule(r: OutfitRule) {
    if (r.rule === 'own') return t('rules.own', { palette: palette(r.palette!.name) })
    const text = t(`rules.${r.rule}`, { colours: list(r.colours.map(colour)) })
    return r.palette ? `${text} · ${r.palette.name}` : text
  }
  return { category, typeName, palette, list, colour, percent, rule }
}
