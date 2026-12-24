import { pruneImports } from '../utils/imports'
import { retrimCutouts, startQueue } from '../utils/queue'

// Runs after migrate.ts (alphabetical): resumes garments left in 'processing' by a crash or restart,
// drops link-import previews nobody confirmed, and trims cutouts saved before trimming existed.
export default defineNitroPlugin(() => {
  void startQueue()
  void pruneImports()
  void retrimCutouts()
})
