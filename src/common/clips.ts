import type { Clip, DateRange, Sort } from '~/types'

const viewsFormatter = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
export const firstClipDate = new Date(2016, 4, 1)

export const clipKey = (clip: Clip) => `${clip.platform}:${clip.id}`

export function randomRank(value: string, seed: number) {
  let hash = seed | 0
  for (let index = 0; index < value.length; index++)
    hash = Math.imul(hash ^ value.charCodeAt(index), 0x45D9F3B)
  hash = Math.imul(hash ^ (hash >>> 16), 0x45D9F3B)
  return (hash ^ (hash >>> 16)) >>> 0
}

export function uniqueClips(clips: Clip[]) {
  return [
    ...new Map(clips.map(clip => [
      clipKey(clip),
      clip,
    ])).values(),
  ]
}
export function formatViews(views: number) {
  return viewsFormatter.format(views)
}
export function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}

export function getDateRange(label = 'All time'): DateRange {
  const from = new Date()
  const to = new Date()
  const days = {
    'Today': 0,
    'Last 7 days': 6,
    'Last 30 days': 29,
    'Last 90 days': 89,
  }
  if (/^\d{4}$/.test(label)) {
    const year = Number(label)
    from.setFullYear(year, 0, 1)
    if (year === firstClipDate.getFullYear())
      from.setMonth(firstClipDate.getMonth(), firstClipDate.getDate())
    if (year < to.getFullYear())
      to.setFullYear(year, 11, 31)
  }
  else if (label in days) {
    from.setDate(from.getDate() - days[label as keyof typeof days])
  }
  else {
    from.setTime(firstClipDate.getTime())
  }
  return {
    from: dateInput(from),
    to: dateInput(to),
    label,
  }
}

export function dateInput(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function filterClips(
  clips: Clip[],
  query: string,
  range: DateRange,
  category: string,
  sort: Sort,
  field = 'all',
  seed = 0,
): Clip[] {
  const start = new Date(`${range.from}T00:00:00`).getTime()
  const end = new Date(`${range.to}T23:59:59.999`).getTime()
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)

  const matches = clips
    .filter((clip) => {
      const date = Date.parse(clip.date)
      const creator = clip.creator || 'Unknown'
      const creatorText = clip.creatorLogin && clip.creatorLogin.toLowerCase() !== creator.toLowerCase()
        ? `${creator} ${clip.creatorLogin}`
        : creator
      const text
        = field === 'creator'
          ? creatorText
          : field === 'title'
            ? clip.title
            : `${clip.title} ${creatorText} ${clip.channel}`
      return (
        date >= start
        && date <= end
        && (!category || clip.category === category)
        && terms.every(term => text.toLowerCase().includes(term))
      )
    })
  if (sort === 'random') {
    return matches
      .map(clip => ({
        clip,
        rank: randomRank(clipKey(clip), seed),
      }))
      .sort((a, b) => a.rank - b.rank)
      .map(item => item.clip)
  }
  return matches.sort((a, b) =>
    sort === 'views'
      ? b.views - a.views
      : sort === 'newest'
        ? Date.parse(b.date) - Date.parse(a.date)
        : Date.parse(a.date) - Date.parse(b.date),
  )
}
