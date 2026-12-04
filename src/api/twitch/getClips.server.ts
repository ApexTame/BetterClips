import type { ClipPage } from '~/types'
import type { TwitchClipPage } from '~/types/twitch'
import { getRecentClips } from './getRecentClips.server.js'

interface Env {
  TWITCH_CLIENT_ID: string
  TWITCH_CLIENT_SECRET: string
}

let token: { value: string, expires: number, clientId: string } | undefined
let pendingToken: Promise<string> | undefined

function failure(status: number, error: string) {
  return Response.json({ error }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

async function appToken(env: Env): Promise<string> {
  if (token?.clientId === env.TWITCH_CLIENT_ID && token.expires > Date.now())
    return token.value
  pendingToken ??= (async () => {
    const response = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: env.TWITCH_CLIENT_ID,
        client_secret: env.TWITCH_CLIENT_SECRET,
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(10_000),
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
  try {
    return await pendingToken
  }
  finally {
    pendingToken = undefined
  }
}

async function helix<T>(path: string, params: URLSearchParams, env: Env, signal: AbortSignal): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const accessToken = await appToken(env)
    const response = await fetch(`https://api.twitch.tv/helix/${path}?${params}`, {
      headers: { 'Client-ID': env.TWITCH_CLIENT_ID, 'Authorization': `Bearer ${accessToken}` },
      signal: AbortSignal.any([
        signal,
        AbortSignal.timeout(15_000),
      ]),
    })
    if (response.status === 401 && attempt === 0) {
      token = undefined
      continue
    }
    if (!response.ok) {
      throw failure(response.status === 429
        ? 429
        : 502, 'Twitch could not load clips. Try again shortly.')
    }
    return await response.json() as T
  }
  throw failure(503, 'Twitch access expired. Check the server credentials.')
}

async function getCreatorLogins(ids: string[], env: Env, signal: AbortSignal) {
  const batchLimit = 100
  const batches = await Promise.all(Array.from({
    length: Math.ceil(ids.length / batchLimit),
  }, (_, index) => {
    const batch = ids.slice(index * batchLimit, (index + 1) * batchLimit)
    return helix<{ data: { id: string, login: string }[] }>(
      'users',
      new URLSearchParams(batch.map(id => ['id', id])),
      env,
      signal,
    ).catch(() => ({ data: [] }))
  }))
  return new Map(batches.flatMap(({ data }) => data.map(user => [user.id, user.login])))
}

export async function getClips({ request, env }: { request: Request, env: Env }): Promise<Response> {
  const query = new URL(request.url).searchParams
  const channel = query.get('channel') || ''
  const category = query.get('category') || ''
  const cursor = query.get('cursor') || ''
  const from = query.get('from') || ''
  const to = query.get('to') || ''
  const sort = query.get('sort') || 'views'
  const dates = [from, to]
  if (
    dates.some(date => !Number.isFinite(Date.parse(date)) || new Date(date).toISOString() !== date)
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

  try {
    const users = category
      ? { data: [] }
      : await helix<{ data: { id: string }[] }>(
          'users',
          new URLSearchParams({ login: channel }),
          env,
          request.signal,
        )
    const user = users.data[0]
    if (!category && !user)
      return failure(404, 'This Twitch channel could not be found.')
    const params = new URLSearchParams({
      first: sort === 'newest'
        ? '100'
        : '50',
      started_at: from,
      ended_at: new Date(Math.min(Date.now(), Date.parse(to))).toISOString(),
      ...(category
        ? { game_id: category }
        : { broadcaster_id: user!.id }),
    })
    if (cursor && sort !== 'newest')
      params.set('after', cursor)
    const result = sort === 'newest'
      ? await getRecentClips(async (from, to, after) => {
          const window = new URLSearchParams(params)
          window.set('started_at', new Date(from).toISOString())
          window.set('ended_at', new Date(to).toISOString())
          if (after)
            window.set('after', after)
          return helix<TwitchClipPage>('clips', window, env, request.signal)
        }, Date.parse(from), Math.min(Date.now(), Date.parse(to)), cursor)
      : await helix<TwitchClipPage>('clips', params, env, request.signal)
    const gameIds = [
      ...new Set(result.data.map(clip => clip.game_id)),
    ].filter(Boolean)
    const creatorIds = [
      ...new Set(result.data.map(clip => clip.creator_id).filter(Boolean)),
    ]
    const [games, creatorLogins] = await Promise.all([
      gameIds.length
        ? helix<{ data: { id: string, name: string }[] }>(
            'games',
            new URLSearchParams(gameIds.map(id => ['id', id])),
            env,
            request.signal,
          ).catch(() => ({ data: [] }))
        : { data: [] },
      getCreatorLogins(creatorIds, env, request.signal),
    ])
    const page: ClipPage = {
      cursor: result.pagination.cursor || null,
      clips: result.data.map(clip => ({
        id: clip.id,
        platform: 'twitch',
        title: clip.title,
        channel: clip.broadcaster_name,
        creator: clip.creator_name,
        creatorLogin: creatorLogins.get(clip.creator_id),
        category: games.data.find(game => game.id === clip.game_id)?.name || 'Uncategorized',
        thumbnail: clip.thumbnail_url,
        views: clip.view_count,
        duration: clip.duration,
        date: clip.created_at,
        url: clip.url,
      })),
    }
    return Response.json(page, {
      headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60' },
    })
  }
  catch (error) {
    return error instanceof Response
      ? error
      : failure(502, 'Twitch is unavailable. Try again shortly.')
  }
}
