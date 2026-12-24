import type { Ref } from 'vue'

type Counts = { processing: number, review: number, error: number }

/** Shared review counts; polls every 3 s while something is still processing. */
export function useCounts() {
  const counts = useState<Counts>('counts', () => ({ processing: 0, review: 0, error: 0 }))
  const timer = useState<ReturnType<typeof setTimeout> | null>('counts-timer', () => null)

  async function refresh() {
    if (timer.value) clearTimeout(timer.value)
    counts.value = await $fetch<Counts>('/api/garments/counts')
    if (import.meta.client && counts.value.processing > 0) timer.value = setTimeout(refresh, 3000)
  }
  return { counts: counts as Ref<Counts>, refresh }
}
