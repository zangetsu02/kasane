import type { Ref } from 'vue'

// Values saved before JSON was used everywhere (a bare style name) are read as plain strings.
function decode(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

/**
 * A ref kept in localStorage under `key`, as JSON. `read` checks what was stored and returns
 * undefined for anything it does not accept, so an old or corrupt entry falls back instead of breaking the page.
 * SPA only (ssr: false): localStorage is there on setup.
 */
export function useStoredRef<T>(key: string, fallback: T, read: (stored: unknown) => T | undefined): Ref<T> {
  const raw = localStorage.getItem(key)
  const value = ref(raw === null ? fallback : read(decode(raw)) ?? fallback) as Ref<T>
  watch(value, v => localStorage.setItem(key, JSON.stringify(v)), { deep: true })
  return value
}
