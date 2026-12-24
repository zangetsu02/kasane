import { describe, expect, it } from 'vitest'
import { useUploader } from '../../app/composables/useUploader'

const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

describe('useUploader', () => {
  it('uploads one file per request, two at a time, and a failure does not stop the rest', async () => {
    let inFlight = 0, maxInFlight = 0
    const calls: string[] = []
    const upload = async (f: File) => {
      calls.push(f.name)
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise(r => setTimeout(r, 5))
      inFlight--
      if (f.name === 'c.jpg') throw new Error('Formato non supportato')
    }
    const { add, items } = useUploader(upload)
    await add(['a', 'b', 'c', 'd', 'e'].map(n => file(`${n}.jpg`)))
    expect(calls.sort()).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'])
    expect(maxInFlight).toBe(2)
    expect(items.value.filter(i => i.state === 'done')).toHaveLength(4)
    expect(items.value.find(i => i.name === 'c.jpg')).toMatchObject({ state: 'failed', error: new Error('Formato non supportato') })
  })
})
