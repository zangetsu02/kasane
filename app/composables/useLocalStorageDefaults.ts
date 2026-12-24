import type { Formality, Season } from '~~/shared/domain'

type Defaults = { formality: Formality[], seasons: Season[] }
const KEY = 'armadio:last-confirmed'

export function useLocalStorageDefaults() {
  const value = ref<Defaults | undefined>()
  if (import.meta.client) {
    try { value.value = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined } catch { /* corrupt entry: ignore */ }
  }
  return reactive({
    value,
    save(d: Defaults) {
      value.value = d
      localStorage.setItem(KEY, JSON.stringify(d))
    }
  })
}
