import type { ClipPage } from '~/types'
import type { TwitchClipPage } from '~/types/twitch'
import { getRecentClips, getRetryAfter } from './getRecentClips.server.js'

interface Env {
  TWITCH_CLIENT_ID: string
  TWITCH_CLIENT_SECRET: string
}

interface CacheEntry<T> {
  value: T
  expires: number
}

const config = {
  cacheTtlMs: 30 * 60_000,
  requestBudgetMs: 7_500,
  scanBudgetMs: 5_000,
  helixBatchLimit: 100,
  asciiUsername: /^\w+$/,
}

const channelCache = new Map<string, CacheEntry<string>>()
const gameCache = new Map<string, CacheEntry<string>>()
const creatorLoginCache = new Map<string, CacheEntry<string>>()

let token: { value: string, expires: number, clientId: string } | undefined
let pendingToken: Promise<string> | undefined
let rateLimit = { remaining: 800, reset: 0 }

function getCached(cache: Map<string, CacheEntry<string>>, key: string) {
  const entry = cache.get(key)
  if (!entry)
    return undefined
  if (entry.expires <= Date.now()) {
    cache.delete(key)
    return undefined
  }
  return entry.value
}

function setCached(cache: Map<string, CacheEntry<string>>, key: string, value: string, limit: number) {
  if (cache.size >= limit) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined)
      cache.delete(oldest)
  }
  cache.set(key, { value, expires: Date.now() + config.cacheTtlMs })
}

function failure(status: number, error: string, extraHeaders?: Record<string, string>) {
  return Response.json({ error }, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  })
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

function awaitWithBudget<T>(promise: Promise<T>, signal: AbortSignal, deadline: number): Promise<T> {
  const remainingMs = deadline - Date.now()
  if (signal.aborted)
    return Promise.reject(signal.reason)
  if (remainingMs <= 0)
    return Promise.reject(failure(504, 'Twitch took too long to respond. Try again shortly.'))
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      done(() => reject(failure(504, 'Twitch took too long to respond. Try again shortly.')))
    }, remainingMs)
    function onAbort() {
      done(() => reject(signal.reason))
    }
    function done(callback: () => void) {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      callback()
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      value => done(() => resolve(value)),
      error => done(() => reject(error)),
    )
  })
}

async function appToken(env: Env, signal: AbortSignal, deadline: number): Promise<string> {
  if (token?.clientId === env.TWITCH_CLIENT_ID && token.expires > Date.now())
    return token.value
  if (!pendingToken) {
    const request = (async () => {
      const response = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id: env.TWITCH_CLIENT_ID,
          client_secret: env.TWITCH_CLIENT_SECRET,
          grant_type: 'client_credentials',
        }),
        signal: AbortSignal.timeout(5_000),
      })
      if (!response.ok)
        throw failure(503, 'Twitch access could not be initialized. Check the server credentials.')
      const result = await response.json() as { access_token: string, expires_in: number }
      token = {
        value: result.access_token,
        expires: Date.now() + (result.expires_in - 60) * 1000,
        clientId: env.TWITCH_CLIENT_ID,
      }
      return token.value
    })()
    pendingToken = request
    const clearPending = () => {
      if (pendingToken === request)
        pendingToken = undefined
    }
    request.then(clearPending, clearPending)
  }
  return awaitWithBudget(pendingToken, signal, deadline)
}

function updateRateLimit(headers: Headers) {
  const remaining = Number(headers.get('ratelimit-remaining'))
  const reset = Number(headers.get('ratelimit-reset'))
  if (Number.isFinite(remaining)) {
    rateLimit = {
      remaining,
      reset: Number.isFinite(reset)
        ? reset * 1000
        : rateLimit.reset,
    }
  }
}

function getConcurrency() {
  if (rateLimit.reset && Date.now() > rateLimit.reset)
    return 3
  if (rateLimit.remaining < 160)
    return 1
  if (rateLimit.remaining < 320)
    return 2
  return 3
}

async function helix<T>(
  path: string,
  params: URLSearchParams,
  env: Env,
  signal: AbortSignal,
  deadline: number,
): Promise<T> {
  let retriedAuth = false
  let retriedRate = false
  let retriedServer = false

  for (let attempt = 0; attempt < 4; attempt++) {
    const accessToken = await appToken(env, signal, deadline)
    const remainingMs = deadline - Date.now()
    if (remainingMs <= 0)
      throw failure(504, 'Twitch took too long to respond. Try again shortly.')
    let response: Response
    try {
      response = await fetch(`https://api.twitch.tv/helix/${path}?${params}`, {
        headers: { 'Client-ID': env.TWITCH_CLIENT_ID, 'Authorization': `Bearer ${accessToken}` },
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(Math.min(6_000, remainingMs)),
        ]),
      })
    }
    catch (error) {
      if (signal.aborted)
        throw error
      if (!retriedServer && deadline - Date.now() > 1_200) {
        retriedServer = true
        await sleep(250 + Math.floor(Math.random() * 250), signal)
        continue
      }
      console.warn(`[twitch] transport failure on /helix/${path}`)
      throw failure(502, 'Twitch could not load clips. Try again shortly.')
    }
    updateRateLimit(response.headers)

    if (response.status === 401 && !retriedAuth) {
      retriedAuth = true
      token = undefined
      continue
    }
    if (response.status === 429) {
      const resetMs = Number(response.headers.get('ratelimit-reset')) * 1000
      const retryAfterSec = Number(response.headers.get('retry-after'))
      const waitMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? retryAfterSec * 1000
        : Number.isFinite(resetMs) && resetMs > Date.now()
          ? resetMs - Date.now() + 100
          : 1_000
      if (!retriedRate && waitMs <= 2_500 && deadline - Date.now() > waitMs + 1_000) {
        retriedRate = true
        await sleep(waitMs, signal)
        continue
      }
      console.warn(`[twitch] 429 on /helix/${path} (remaining=${response.headers.get('ratelimit-remaining')}, reset=${response.headers.get('ratelimit-reset')})`)
      const retryHeader = String(Math.max(1, Math.min(60, Math.ceil(waitMs / 1000))))
      throw failure(429, 'Twitch rate limit reached. Try again shortly.', { 'Retry-After': retryHeader })
    }
    if (response.status >= 500 && !retriedServer && deadline - Date.now() > 1_200) {
      retriedServer = true
      await sleep(250 + Math.floor(Math.random() * 250), signal)
      continue
    }
    if (!response.ok) {
      console.warn(`[twitch] ${response.status} on /helix/${path}`)
      throw failure(502, 'Twitch could not load clips. Try again shortly.')
    }
    return await response.json() as T
  }
  throw failure(503, 'Twitch access expired. Check the server credentials.')
}

async function resolveBroadcasterId(login: string, env: Env, signal: AbortSignal, deadline: number): Promise<string | null> {
  const key = login.toLowerCase()
  const cached = getCached(channelCache, key)
  if (cached)
    return cached
  const users = await helix<{ data: { id: string }[] }>(
    'users',
    new URLSearchParams({ login: key }),
    env,
    signal,
    deadline,
  )
  const id = users.data[0]?.id || null
  if (id)
    setCached(channelCache, key, id, 500)
  return id
}

async function resolveCachedBatch<T extends { id: string }>(
  ids: string[],
  cache: Map<string, CacheEntry<string>>,
  cacheLimit: number,
  path: string,
  pickValue: (item: T) => string,
  env: Env,
  signal: AbortSignal,
  deadline: number,
  values = new Map<string, string>(),
) {
  const missing: string[] = []
  for (const id of ids) {
    const cached = getCached(cache, id)
    if (cached)
      values.set(id, cached)
    else
      missing.push(id)
  }
  let incomplete = false
  let retryAfter: number | undefined
  if (missing.length) {
    const settled = await Promise.allSettled(Array.from({
      length: Math.ceil(missing.length / config.helixBatchLimit),
    }, (_, index) => {
      const batch = missing.slice(index * config.helixBatchLimit, (index + 1) * config.helixBatchLimit)
      return helix<{ data: T[] }>(
        path,
        new URLSearchParams(batch.map(id => ['id', id])),
        env,
        signal,
        deadline,
      )
    }))
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        for (const item of outcome.value.data) {
          const value = pickValue(item)
          setCached(cache, item.id, value, cacheLimit)
          values.set(item.id, value)
        }
      }
      else {
        incomplete = true
        const delay = getRetryAfter(outcome.reason)
        if (delay)
          retryAfter = Math.max(retryAfter ?? 0, delay)
      }
    }
  }
  return { values, incomplete, retryAfter }
}

function resolveCreatorLogins(clips: TwitchClipPage['data'], env: Env, signal: AbortSignal, deadline: number) {
  const values = new Map<string, string>()
  const localizedIds = new Set<string>()
  for (const clip of clips) {
    if (!clip.creator_id)
      continue
    // Twitch guarantees ASCII display names match login case-insensitively; only localized names need /helix/users.
    if (config.asciiUsername.test(clip.creator_name))
      values.set(clip.creator_id, clip.creator_name.toLowerCase())
    else
      localizedIds.add(clip.creator_id)
  }
  return resolveCachedBatch<{ id: string, login: string }>(
    [...localizedIds],
    creatorLoginCache,
    5_000,
    'users',
    user => user.login,
    env,
    signal,
    deadline,
    values,
  )
}

export async function getClips({ request, env }: { request: Request, env: Env }): Promise<Response> {
  const query = new URL(request.url).searchParams
  const channel = query.get('channel') || ''
  const category = query.get('category') || ''
  const cursor = query.get('cursor') || ''
  const from = query.get('from') || ''
  const to = query.get('to') || ''
  const sort = query.get('sort') || 'views'
  if (
    [from, to].some(date => !Number.isFinite(Date.parse(date)) || new Date(date).toISOString() !== date)
    || from > to
    || Date.parse(from) > Date.now()
    || (category
      ? !/^\d{1,20}$/.test(category) || Boolean(channel)
      : !/^[\w-]{1,40}$/.test(channel))
    || cursor.length > 2048
    || !['views', 'newest'].includes(sort)
  ) {
    return failure(400, 'Choose a valid channel or category and date range.')
  }
  if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET)
    return failure(503, 'Public Twitch history is not configured yet.')

  const startedAt = Date.now()
  const requestDeadline = startedAt + config.requestBudgetMs
  const scanDeadline = startedAt + config.scanBudgetMs

  try {
    const broadcasterId = category
      ? null
      : await resolveBroadcasterId(channel, env, request.signal, requestDeadline)
    if (!category && !broadcasterId)
      return failure(404, 'This Twitch channel could not be found.')
    const endedAt = Math.min(Date.now(), Date.parse(to))
    const params = new URLSearchParams({
      first: sort === 'newest' || cursor
        ? '100'
        : '50',
      started_at: from,
      ended_at: new Date(endedAt).toISOString(),
      ...(category
        ? { game_id: category }
        : { broadcaster_id: broadcasterId! }),
    })
    if (cursor && sort !== 'newest')
      params.set('after', cursor)
    const result: TwitchClipPage & { retryAfter?: number } = sort === 'newest'
      ? await getRecentClips(async (windowFrom, windowTo, after, windowSignal) => {
          const windowParams = new URLSearchParams(params)
          windowParams.set('started_at', new Date(windowFrom).toISOString())
          windowParams.set('ended_at', new Date(windowTo).toISOString())
          if (after)
            windowParams.set('after', after)
          return helix<TwitchClipPage>('clips', windowParams, env, windowSignal ?? request.signal, requestDeadline)
        }, Date.parse(from), endedAt, cursor, {
          getConcurrency,
          deadline: scanDeadline,
          signal: request.signal,
        })
      : await helix<TwitchClipPage>('clips', params, env, request.signal, requestDeadline)
    const gameIds = [
      ...new Set(result.data.map(clip => clip.game_id)),
    ].filter(Boolean)
    const [games, creatorLogins] = await Promise.all([
      resolveCachedBatch<{ id: string, name: string }>(
        gameIds,
        gameCache,
        1_000,
        'games',
        game => game.name,
        env,
        request.signal,
        requestDeadline,
      ),
      resolveCreatorLogins(result.data, env, request.signal, requestDeadline),
    ])
    const retryAfter = Math.max(
      result.retryAfter ?? 0,
      games.retryAfter ?? 0,
      creatorLogins.retryAfter ?? 0,
    ) || undefined
    const noStore = Boolean(retryAfter || games.incomplete || creatorLogins.incomplete)
    const page: ClipPage = {
      cursor: result.pagination.cursor || null,
      clips: result.data.map(clip => ({
        id: clip.id,
        platform: 'twitch',
        title: clip.title,
        channel: clip.broadcaster_name,
        creator: clip.creator_name,
        creatorLogin: creatorLogins.values.get(clip.creator_id),
        category: games.values.get(clip.game_id) || 'Uncategorized',
        thumbnail: clip.thumbnail_url,
        views: clip.view_count,
        duration: clip.duration,
        date: clip.created_at,
        url: clip.url,
      })),
    }
    const headers: Record<string, string> = {
      'Cache-Control': noStore
        ? 'no-store'
        : 'public, max-age=30, s-maxage=60',
    }
    if (retryAfter)
      headers['Retry-After'] = String(retryAfter)
    return Response.json(page, { headers })
  }
  catch (error) {
    if (request.signal.aborted)
      return new Response(null, { status: 499 })
    return error instanceof Response
      ? error
      : failure(502, 'Twitch is unavailable. Try again shortly.')
  }
}
