import { describe, expect, it } from 'vitest'
import { sharedUrl } from '../../shared/share'

describe('sharedUrl', () => {
  it('finds the link in a share sheet sentence', () => {
    expect(sharedUrl({ text: 'Guarda questo articolo su Zalando https://www.zalando.it/x-a11.html' })).toBe('https://www.zalando.it/x-a11.html')
    expect(sharedUrl({ url: 'https://www.asos.com/it/prd/1' })).toBe('https://www.asos.com/it/prd/1')
    expect(sharedUrl({ text: 'niente link qui' })).toBeNull()
  })
  it('prefers url, then text, then title, and ignores non-web schemes', () => {
    expect(sharedUrl({ url: 'javascript:alert(1)', title: 'Zara https://www.zara.com/it/it/x-p1.html' })).toBe('https://www.zara.com/it/it/x-p1.html')
    expect(sharedUrl({})).toBeNull()
  })
})
