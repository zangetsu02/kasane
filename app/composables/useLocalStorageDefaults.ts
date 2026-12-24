import type { Season } from '~~/shared/domain'

// Styles come from the category instead (defaultStyles), so only seasons are remembered.
type Defaults = { seasons: Season[] }
const KEY = 'armadio:last-confirmed-v2'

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
