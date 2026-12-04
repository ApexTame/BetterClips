import type { BrowsePage, ClipFilters, ClipQuery, Platform } from '~/types'
import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { filterClips, randomRank } from '~/common/clips'
import { useClips } from '~/common/useClips'

const exploreChannels: Record<Platform, string[]> = {
  twitch: [
    'silent',
    'buddha',
    'xqc',
    'lirik',
    'shroud',
    'tarik',
    'caseoh_',
    'kaicenat',
    'ironmouse',
    'cohhcarnage',
    'ibai',
    'sodapoppin',
  ],
  kick: [
    'silent',
    'buddha',
    'xqc',
    'adinross',
    'westcol',
    'n3on',
    'yourrage',
    'nmplol',
    'trainwreckstv',
    'roshtein',
    'zerkaa',
    'lospollostv',
  ],
}

function getQueries(page: BrowsePage, filters: Pick<ClipFilters, 'platform' | 'range' | 'kickName' | 'sort'>): ClipQuery[] {
  const { feed, channel, game } = page
  const { platform, range, kickName } = filters
  const sort = filters.sort === 'newest'
    ? 'newest'
    : undefined
  if (game) {
    return [
      {
        platform: 'twitch',
        channel: '',
        category: game.id,
        range,
        sort,
      },
    ]
  }
  if (feed !== 'discover')
    return []
  const platforms: Platform[] = platform === 'all'
    ? ['twitch', 'kick']
    : [platform]
  return platforms.flatMap((provider) => {
    const names = channel
      ? [
          provider === 'kick'
            ? kickName || channel
            : channel,
        ]
      : [...exploreChannels[provider]]
          .sort((a, b) => randomRank(a, page.seed) - randomRank(b, page.seed))
          .slice(0, 4)
    return names.map(channel => ({
      platform: provider,
      channel,
      range,
      sort,
    }))
  })
}

export function useClipFeed(page: BrowsePage, filters: ClipFilters) {
  const { range, category, sort, field, platform, kickName } = filters
  const newest = sort === 'newest'
  const queries = useMemo(() => getQueries(page, {
    platform,
    range: { from: range.from, to: range.to, label: range.label },
    kickName,
    sort: newest ? 'newest' : 'views',
  }), [
    page,
    platform,
    range.from,
    range.to,
    range.label,
    kickName,
    newest,
  ])
  const query = useDeferredValue(filters.query)
  const endRef = useRef<HTMLDivElement>(null)
  const searching = Boolean(query.trim() || category)
  const feed = useClips(queries, Boolean(searching && (page.channel || page.game)))
  const { loading, hasMore, load } = feed
  const clips = useDeferredValue(feed.clips)
  const results = useMemo(() => filterClips(clips, query, range, category, sort, field, page.seed), [
    clips,
    query,
    range,
    category,
    sort,
    field,
    page.seed,
  ])
  const categories = useMemo(() => [
    ...new Set(clips.map(clip => clip.category)),
  ].sort(), [clips])

  useEffect(() => {
    if (page.feed === 'search' || loading || !hasMore)
      return
    if (searching) {
      void load()
      return
    }
    const end = endRef.current
    if (!end)
      return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting)
        void load()
    }, { rootMargin: '500px' })
    observer.observe(end)
    return () => observer.disconnect()
  }, [
    page.feed,
    loading,
    searching,
    hasMore,
    load,
  ])

  return {
    ...feed,
    results,
    categories,
    searching,
    pending: query !== filters.query || clips !== feed.clips,
    endRef,
    errors: feed.errors.filter(error => !error.endsWith('Public Twitch history is not configured yet.')),
  }
}
