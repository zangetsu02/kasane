import { vi } from 'vitest'

// Outside Nitro there is no auto-imported useRuntimeConfig: map NUXT_* env vars the way Nitro does.
// Tests set NUXT_DATA_DIR through useTempData (helpers.ts); with none set, server utils refuse to pick a folder.
vi.stubGlobal('useRuntimeConfig', () => ({
  dataDir: process.env.NUXT_DATA_DIR,
  rembgUrl: process.env.NUXT_REMBG_URL,
  browserWs: process.env.NUXT_BROWSER_WS
}))
