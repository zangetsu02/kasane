export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('close', releaseDb)
  try {
    migrateDB(useDb())
  } catch (e) {
    console.error('[db] migration failed:', e)
    // Nitro swallows plugin errors in production; fail fast instead of serving without a schema.
    if (!import.meta.dev) process.exit(1)
    throw e
  }
})
