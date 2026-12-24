import { pruneImports } from '../utils/imports'
import { startQueue } from '../utils/queue'

// Runs after migrate.ts (alphabetical): resumes garments left in 'processing' by a crash or restart,
// and drops link-import previews nobody confirmed.
export default defineNitroPlugin(() => {
  void startQueue()
  void pruneImports()
})
