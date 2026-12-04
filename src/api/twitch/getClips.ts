import type { ClipPage, ClipQuery } from '~/types'

let cooldownUntil = 0

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export async function getClips(
  { channel, cursor, category, range, sort }: ClipQuery,
  signal?: AbortSignal,
  onProgress?: (fraction: number) => void,
): Promise<ClipPage> {
  const from = new Date(`${range.from}T00:00:00`).getTime()
  const to = new Date(`${range.to}T23:59:59.999`).getTime()
  const params = new URLSearchParams({
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    ...(category
      ? { category }
      : { channel }),
  })
  if (cursor)
    params.set('cursor', cursor)
  if (sort)
    params.set('sort', sort)

  const pendingCooldown = cooldownUntil - Date.now()
  if (pendingCooldown > 0)
    await sleep(Math.min(60_000, pendingCooldown), signal)

  let page: ClipPage | undefined
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response
    try {
      response = await fetch(`/api/twitch/clips?${params}`, {
        signal: signal
          ? AbortSignal.any([
              signal,
              AbortSignal.timeout(15_000),
            ])
          : AbortSignal.timeout(15_000),
      })
      if (response.ok) {
        page = await response.json() as ClipPage
        const partialRetryAfter = Number(response.headers.get('retry-after'))
        if (Number.isFinite(partialRetryAfter) && partialRetryAfter > 0)
          cooldownUntil = Math.max(cooldownUntil, Date.now() + Math.min(60_000, partialRetryAfter * 1000))
        break
      }
    }
    catch (error) {
      if (signal?.aborted)
        throw error
      if (attempt === 2)
        throw error
      await sleep(800 * (attempt + 1), signal)
      continue
    }
    const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504
    if (!retryable || attempt === 2) {
      const result = await response.json().catch(() => null) as { error?: string } | null
      throw new Error(result?.error || 'Public Twitch history is unavailable. Try again shortly.')
    }
    const retryAfter = Number(response.headers.get('retry-after'))
    const delayMs = response.status === 429 && Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(60_000, retryAfter * 1000)
      : 800 * (attempt + 1)
    await sleep(delayMs, signal)
  }

  if (!page)
    throw new Error('Public Twitch history is unavailable. Try again shortly.')

  if (sort === 'newest') {
    const end = Math.min(Date.now(), to)
    const match = page.cursor
      ? /^newest:(\d{1,16}):/.exec(page.cursor)
      : null
    if (!page.cursor) {
      onProgress?.(1)
    }
    else if (match) {
      const current = Number(match[1])
      onProgress?.(end > from
        ? Math.max(0, Math.min(1, (end - current) / (end - from)))
        : 1)
    }
  }
  return page
}
