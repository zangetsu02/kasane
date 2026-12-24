const SAVED_FOR_MS = 2000

/** Runs a save: busy while it runs, its message and field errors on failure, `saved` for 2 s on success. */
export function useSaveAction(fallbackKey = 'errors.saveFailed') {
  const { t } = useI18n()
  const busy = ref(false)
  const error = ref('')
  const fields = ref<Record<string, string>>({})
  const saved = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  async function run(action: () => Promise<unknown>): Promise<void> {
    busy.value = true
    error.value = ''
    fields.value = {}
    try {
      await action()
      saved.value = true
      clearTimeout(timer)
      timer = setTimeout(() => (saved.value = false), SAVED_FOR_MS)
    } catch (e) {
      ({ message: error.value, fields: fields.value } = apiError(e, t, t(fallbackKey)))
    } finally {
      busy.value = false
    }
  }
  onScopeDispose(() => clearTimeout(timer))
  return { busy, error, fields, saved, run }
}
