import type { ClipPage, ClipQuery } from '~/types'
import type { KickClip } from '~/types/kick'
import { request } from '~/api/request'

export async function getClips(
  { channel, range, cursor, sort }: ClipQuery,
  signal?: AbortSignal,
  onProgress?: (fraction: number) => void,
): Promise<ClipPage> {
  const params = new URLSearchParams({
    sort: range.label === 'All time' && sort !== 'newest'
      ? 'view'
      : 'date',
  })
  if (cursor)
    params.set('cursor', cursor)
  const from = new Date(`${range.from}T00:00:00`).getTime()
  const to = new Date(`${range.to}T23:59:59.999`).getTime()
  const seen = new Set(cursor
    ? [cursor]
    : [])
  let clips: KickClip[]
  let next: string | null
  let newest: number | undefined
  do {
    const result = await request<{ clips: KickClip[], nextCursor?: string }>(
      `https://kick.com/api/v2/channels/${encodeURIComponent(channel)}/clips?${params}`,
      signal,
    )
    const dates = result.clips.map(clip => Date.parse(clip.created_at)).filter(Number.isFinite)
    if (dates.length) {
      newest ??= Math.max(...dates)
      onProgress?.(newest <= to
        ? 1
        : Math.max(0, Math.min(1, (newest - Math.min(...dates)) / (newest - to))))
    }
    clips = result.clips.filter(clip => Date.parse(clip.created_at) >= from && Date.parse(clip.created_at) <= to)
    const pastRange = range.label !== 'All time' && result.clips.some(clip => Date.parse(clip.created_at) < from)
    next = !pastRange && result.nextCursor && !seen.has(result.nextCursor)
      ? result.nextCursor
      : null
    if (next) {
      seen.add(next)
      params.set('cursor', next)
    }
    // Kick only accepts a sort order and cursor, so older ranges need chronological paging.
  } while (range.label !== 'All time' && !clips.length && next)
  return {
    cursor: next,
    clips: clips.map(clip => ({
      id: clip.id,
      platform: 'kick',
      title: clip.title,
      channel: clip.channel.username,
      creator: clip.creator?.username ?? 'Unknown',
      category: clip.category?.name ?? 'Uncategorized',
      thumbnail: clip.thumbnail_url,
      views: clip.views,
      duration: clip.duration,
      date: clip.created_at,
      url: `https://kick.com/${encodeURIComponent(clip.channel.slug)}/clips/${encodeURIComponent(clip.id)}`,
      video: clip.clip_url,
    })),
  }
}
