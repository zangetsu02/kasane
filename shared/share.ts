// What a share sheet sends to /carica: Android puts the link in `url`, or inside a sentence in `text`.
const LINK = /https?:\/\/\S+/

export function sharedUrl(query: Record<string, unknown>): string | null {
  const { url, text, title } = query
  if (typeof url === 'string' && /^https?:\/\//.test(url)) return url
  for (const v of [text, title]) {
    const m = typeof v === 'string' ? v.match(LINK) : null
    if (m) return m[0]
  }
  return null
}
