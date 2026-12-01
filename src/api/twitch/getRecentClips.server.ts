import type { TwitchClipPage } from '~/types/twitch'

const minute = 60_000
const day = 24 * 60 * minute

export async function getRecentClips(
  getPage: (from: number, to: number, cursor?: string) => Promise<TwitchClipPage>,
  from: number,
  to: number,
  cursor: string,
): Promise<TwitchClipPage> {
  const first = Math.floor(from / minute) * minute
  const last = Math.ceil(to / minute) * minute
  const match = /^newest:(\d{1,16}):(\d{1,16})$/.exec(cursor)
  let end = match
    ? Number(match[1])
    : last
  let span = match
    ? Number(match[2])
    : day
  if (cursor && (!match || end <= first || end > last || span < minute || span > Math.max(day, last - first) || end % minute || span % minute))
    throw Response.json({ error: 'Invalid newest clips cursor.' }, { status: 400 })

  // Helix orders by views. Read complete time windows before moving backward.
  while (end > first) {
    const start = Math.max(first, end - span)
    let page = await getPage(start, end)
    if (page.pagination.cursor && end - start > minute) {
      span = Math.max(minute, Math.floor((end - start) / minute / 2) * minute)
      continue
    }
    const clips = [...page.data]
    const seen = new Set<string>()
    while (page.pagination.cursor) {
      const after = page.pagination.cursor
      if (seen.has(after))
        throw new Error('Twitch repeated a clips cursor.')
      seen.add(after)
      page = await getPage(start, end, after)
      clips.push(...page.data)
    }
    const data = clips
      .filter((clip) => {
        const date = Date.parse(clip.created_at)
        return date >= from && date <= to && date >= start && date < end
      })
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    if (data.length) {
      return {
        data,
        pagination: {
          cursor: start > first
            ? `newest:${start}:${span}`
            : undefined,
        },
      }
    }
    end = start
    span = Math.min(Math.max(day, last - first), span * 2)
    span = Math.ceil(span / minute) * minute
  }
  return { data: [], pagination: {} }
}
