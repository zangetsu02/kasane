import { showsGender, type Gender, type GenderSetting } from '~~/shared/domain'

type Settings = { gender: GenderSetting }

/** Owner settings, shared by every page; saved on the server so phone and PC agree. */
export function useSettings() {
  const { data, refresh } = useFetch<Settings>('/api/settings', { key: 'settings', default: () => ({ gender: 'entrambi' as const }) })
  async function save(next: Settings) {
    data.value = await $fetch<Settings>('/api/settings', { method: 'PUT', body: next })
  }
  const shows = (g: Gender) => showsGender(data.value.gender, g)
  return { settings: data, save, shows, refresh }
}
