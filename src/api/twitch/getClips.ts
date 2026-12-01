import type { ClipPage, ClipQuery } from '~/types'

export async function getClips(
  { channel, cursor, category, range, sort }: ClipQuery,
  signal?: AbortSignal,
): Promise<ClipPage> {
  const params = new URLSearchParams({
    from: new Date(`${range.from}T00:00:00`).toISOString(),
    to: new Date(`${range.to}T23:59:59.999`).toISOString(),
    ...(category
      ? { category }
      : { channel }),
  })
  if (cursor)
    params.set('cursor', cursor)
  if (sort)
    params.set('sort', sort)
  const response = await fetch(`/api/twitch/clips?${params}`, {
    signal: signal
      ? AbortSignal.any([
          signal,
          AbortSignal.timeout(20_000),
        ])
      : AbortSignal.timeout(20_000),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { error?: string } | null
    throw new Error(result?.error || 'Public Twitch history is unavailable. Try again shortly.')
  }
  return response.json()
}
