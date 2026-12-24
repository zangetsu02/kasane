import { prepareFashionModel } from '../utils/fashion-model'
import { toHttp } from '../utils/http'
import { saveSettings } from '../utils/settings'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const saved = toHttp(() => saveSettings(body))
  // Turning the AI on starts the download now, so the first upload does not wait for it.
  if ((body as { ai?: unknown } | null)?.ai === true) prepareFashionModel()
  return saved
})
