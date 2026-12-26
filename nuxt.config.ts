import { cpSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@ui-sdk/vue', '@nuxtjs/i18n'],
  // Personal PWA on a private network: no SEO, and client-only avoids hydration issues with localStorage.
  ssr: false,
  // Page changes crossfade, and the garment opened from the grid grows into its page (Nuxt skips it under reduced motion).
  experimental: { viewTransition: true },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: {
    dataDir: './data', // NUXT_DATA_DIR
    rembgUrl: 'http://localhost:8000', // NUXT_REMBG_URL
    browserWs: 'ws://localhost:3333' // NUXT_BROWSER_WS
  },
  app: {
    head: {
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' }
      ],
      link: [{ rel: 'manifest', href: '/manifest.webmanifest' }, { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }]
    }
  },
  i18n: {
    // Italian URLs stay as they are in every language.
    strategy: 'no_prefix',
    defaultLocale: 'it',
    locales: [
      { code: 'it', language: 'it-IT', name: 'Italiano', file: 'it.json' },
      { code: 'en', language: 'en-GB', name: 'English', file: 'en.json' }
    ],
    // First visit: the browser's language if we have it; the choice made in Settings is kept in a cookie.
    detectBrowserLanguage: { useCookie: true, cookieKey: 'kasane_locale', fallbackLocale: 'it' }
  },
  hooks: {
    // The migrator needs a real folder: ship it next to .output/server/index.mjs.
    'nitro:build:public-assets': (nitro) => {
      cpSync('server/database/migrations', join(nitro.options.output.serverDir, 'migrations'), { recursive: true })
    }
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false }
})
