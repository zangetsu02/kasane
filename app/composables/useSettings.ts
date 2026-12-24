import { showsGender, type Gender } from '~~/shared/domain'
import type { Settings } from '~~/shared/types'

/** Owner settings, shared by every page; saved on the server so phone and PC agree. */
export function useSettings() {
  const { data } = useFetch<Settings>('/api/settings', { key: 'settings', default: (): Settings => ({ gender: 'both', ai: false, rulesOff: [], colourPairs: [] }) })
  async function save(next: Partial<Settings>) {
    data.value = await $fetch<Settings>('/api/settings', { method: 'PUT', body: next })
  }
  const shows = (g: Gender) => showsGender(data.value.gender, g)
  return { settings: data, save, shows }
}
