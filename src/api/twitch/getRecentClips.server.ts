import type { TwitchClipPage } from '~/types/twitch'

const minute = 60_000
const day = 24 * 60 * minute
const limits = {
  week: 7 * day,
  maxAdaptiveSpan: 90 * day,
  maxPagesPerWindow: 4,
  maxTotalPagesPerMinute: 15,
  maxRequestsPerCall: 12,
  maxClipsPerCall: 300,
  maxDurationMs: 5_000,
  sparseWindow: 40,
  denseWindow: 250,
}

interface Options {
  getConcurrency?: () => number
  deadline?: number
  signal?: AbortSignal
}

interface RecentClipsResult extends TwitchClipPage {
  retryAfter?: number
}

export function getRetryAfter(error: unknown): number | undefined {
  if (!(error instanceof Response) || error.status !== 429)
    return undefined
  const value = Number(error.headers.get('retry-after'))
  return Number.isFinite(value) && value > 0
    ? value
    : undefined
}

export async function getRecentClips(
  getPage: (from: number, to: number, cursor?: string, signal?: AbortSignal) => Promise<TwitchClipPage>,
  from: number,
  to: number,
  cursor: string,
  options: Options = {},
): Promise<RecentClipsResult> {
  const first = Math.floor(from / minute) * minute
  const last = Math.ceil(to / minute) * minute
  const maxSpan = Math.max(minute, last - first)
  const initialSpan = Math.min(maxSpan, last - first > 30 * day
    ? limits.week
    : day)
  const match = /^newest:(\d{1,16}):(\d{1,16})(?::(\d{1,2}):([\w+/=-]{1,512}))?$/.exec(cursor)
  let end = match
    ? Number(match[1])
    : last
  let span = match
    ? Number(match[2])
    : initialSpan
  let minutePages = match?.[3]
    ? Number(match[3])
    : 0
  let resumeAfter = match?.[4] || ''

  if (
    cursor
    && (
      !match
      || end <= first
      || end > last
      || span < minute
      || span > maxSpan
      || end % minute
      || span % minute
      || (resumeAfter && (span !== minute || minutePages < 1 || minutePages >= limits.maxTotalPagesPerMinute))
    )
  ) {
    throw Response.json({ error: 'Invalid newest clips cursor.' }, { status: 400 })
  }

  const initial = { end, span, resumeAfter }
  const deadline = options.deadline ?? (Date.now() + limits.maxDurationMs)
  const collected: TwitchClipPage['data'] = []
  let requests = 0
  let retryAfter: number | undefined

  const madeProgress = () =>
    collected.length > 0 || end < initial.end || span !== initial.span || resumeAfter !== initial.resumeAfter

  const recordRetryAfter = (error: unknown) => {
    const delay = getRetryAfter(error)
    if (delay)
      retryAfter = Math.max(retryAfter ?? 0, delay)
  }

  const appendWindowClips = (clips: TwitchClipPage['data'], window: { start: number, end: number }) => {
    for (const clip of clips) {
      const date = Date.parse(clip.created_at)
      if (date >= from && date <= to && date >= window.start && date < window.end)
        collected.push(clip)
    }
  }

  const callSignal = () => {
    if (!madeProgress())
      return options.signal
    const budget = AbortSignal.timeout(Math.max(500, deadline - Date.now()))
    return options.signal
      ? AbortSignal.any([options.signal, budget])
      : budget
  }

  // Helix orders by views. Scan disjoint windows in bounded parallel batches, paging
  // moderately dense windows and checkpointing one-minute windows so no clips are skipped.
  while (end > first) {
    if (options.signal?.aborted)
      throw options.signal.reason
    if (madeProgress() && (collected.length >= limits.maxClipsPerCall || requests >= limits.maxRequestsPerCall || Date.now() >= deadline))
      break

    const desired = resumeAfter
      ? 1
      : Math.max(1, Math.min(3, options.getConcurrency?.() ?? 3, limits.maxRequestsPerCall - requests))
    const windows: { start: number, end: number }[] = []
    let probeEnd = end
    for (let index = 0; index < desired && probeEnd > first; index++) {
      const start = Math.max(first, probeEnd - span)
      windows.push({ start, end: probeEnd })
      probeEnd = start
    }

    requests += windows.length
    const batchSignal = callSignal()
    const settled = await Promise.allSettled(
      windows.map((window, index) => getPage(
        window.start,
        window.end,
        index === 0
          ? resumeAfter || undefined
          : undefined,
        batchSignal,
      )),
    )
    for (const outcome of settled) {
      if (outcome.status === 'rejected')
        recordRetryAfter(outcome.reason)
    }

    let stopped = false
    for (let index = 0; index < windows.length; index++) {
      const outcome = settled[index]!
      if (outcome.status === 'rejected') {
        if (!madeProgress())
          throw outcome.reason
        stopped = true
        break
      }

      const window = windows[index]!
      const windowClips = [...outcome.value.data]
      const startingAfter = index === 0
        ? resumeAfter
        : ''
      const startingMinutePages = index === 0
        ? minutePages
        : 0
      const seen = new Set<string>(startingAfter
        ? [startingAfter]
        : [])
      let page = outcome.value
      let pages = 1
      let nextAfter = ''
      let repeatedCursor = false

      try {
        while (page.pagination.cursor) {
          const after = page.pagination.cursor
          if (seen.has(after)) {
            repeatedCursor = true
            throw new Error('Twitch repeated a clips cursor.')
          }
          if (window.end - window.start <= minute && startingMinutePages + pages >= limits.maxTotalPagesPerMinute) {
            repeatedCursor = true
            throw new Error('Twitch exceeded the one-minute pagination limit.')
          }
          if (pages >= limits.maxPagesPerWindow || (madeProgress() && (requests >= limits.maxRequestsPerCall || Date.now() >= deadline))) {
            nextAfter = after
            break
          }
          seen.add(after)
          requests++
          pages++
          page = await getPage(window.start, window.end, after, callSignal())
          windowClips.push(...page.data)
        }
      }
      catch (error) {
        if (repeatedCursor || !madeProgress()) {
          if (!madeProgress())
            throw error
          stopped = true
          break
        }
        recordRetryAfter(error)
        const advancedCursor = page.pagination.cursor
        if (
          window.end - window.start <= minute
          && advancedCursor
          && advancedCursor !== startingAfter
          && startingMinutePages + pages < limits.maxTotalPagesPerMinute
        ) {
          appendWindowClips(windowClips, window)
          span = minute
          minutePages = startingMinutePages + pages
          resumeAfter = advancedCursor
        }
        stopped = true
        break
      }

      if (nextAfter) {
        if (window.end - window.start > minute) {
          if (pages >= limits.maxPagesPerWindow)
            span = Math.max(minute, Math.floor((window.end - window.start) / minute / 2) * minute)
          minutePages = 0
          resumeAfter = ''
        }
        else {
          appendWindowClips(windowClips, window)
          span = minute
          minutePages = startingMinutePages + pages
          resumeAfter = nextAfter
        }
        stopped = true
        break
      }

      appendWindowClips(windowClips, window)
      end = window.start
      minutePages = 0
      resumeAfter = ''
      if (windowClips.length < limits.sparseWindow)
        span = Math.min(maxSpan, limits.maxAdaptiveSpan, Math.ceil(span * 2 / minute) * minute)
      else if (windowClips.length > limits.denseWindow && window.end - window.start > minute)
        span = Math.max(minute, Math.floor((window.end - window.start) / minute / 2) * minute)

      if (collected.length >= limits.maxClipsPerCall) {
        stopped = true
        break
      }
    }

    if (stopped)
      break
  }

  const unique = [
    ...new Map(collected.map(clip => [clip.id, clip])).values(),
  ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))

  return {
    data: unique,
    pagination: {
      cursor: end > first
        ? resumeAfter
          ? `newest:${end}:${minute}:${minutePages}:${resumeAfter}`
          : `newest:${end}:${span}`
        : undefined,
    },
    retryAfter,
  }
}
