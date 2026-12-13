export type SchemeUpdate = { title: string; link: string; date: string; source: string }

// Trust nothing from the JSON file: keep only well-formed items with https links.
export function cleanUpdates(data: unknown): SchemeUpdate[] {
  const items = (data as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  const out: SchemeUpdate[] = []
  for (const it of items) {
    const { title, link, date, source } = (it ?? {}) as Record<string, unknown>
    if (typeof title !== 'string' || typeof link !== 'string' || typeof date !== 'string' || typeof source !== 'string') continue
    if (!/^https:\/\/[^\s<>"']+$/.test(link) || !title.trim()) continue
    out.push({ title: title.slice(0, 200), link, date: date.slice(0, 10), source: source.slice(0, 60) })
  }
  return out.slice(0, 5)
}
