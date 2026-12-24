import { startQueue } from '../utils/queue'

// Runs after migrate.ts (alphabetical): resumes garments left in 'processing' by a crash or restart.
export default defineNitroPlugin(() => {
  void startQueue()
})
