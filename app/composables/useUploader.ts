import { ref } from 'vue'
import { apiError } from '../utils/api-error'

export type UploadItem = { name: string, state: 'queued' | 'uploading' | 'done' | 'failed', error?: string }

const CONCURRENCY = 2

async function defaultUpload(f: File): Promise<void> {
  const body = new FormData()
  body.append('file', f)
  await $fetch('/api/garments', { method: 'POST', body })
}

// A network failure has no response body, only its own message.
const errorMessage = (e: unknown): string => apiError(e, (e as Error | null)?.message ?? 'Caricamento non riuscito').message

/** One file per request so a large batch never becomes one huge multipart body. */
export function useUploader(upload: (f: File) => Promise<void> = defaultUpload) {
  const items = ref<UploadItem[]>([])

  async function add(files: File[]): Promise<void> {
    const start = items.value.length
    items.value.push(...files.map(f => ({ name: f.name, state: 'queued' as const })))
    let next = 0
    const worker = async () => {
      while (next < files.length) {
        const i = next++
        const item = items.value[start + i]!
        item.state = 'uploading'
        try {
          await upload(files[i]!)
          item.state = 'done'
        } catch (e) {
          Object.assign(item, { state: 'failed', error: errorMessage(e) })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker))
  }

  return { add, items }
}
