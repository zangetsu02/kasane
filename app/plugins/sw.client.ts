export default defineNuxtPlugin(() => {
  if (!import.meta.dev && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(e => console.error('[sw] registration failed', e))
  }
})
