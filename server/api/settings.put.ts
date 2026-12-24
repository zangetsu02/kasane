import { toHttp } from '../utils/http'
import { saveSettings } from '../utils/settings'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  return toHttp(() => saveSettings(body))
})
