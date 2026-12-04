import type { Clip, ClipQuery, Platform } from '~/types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getClips } from '~/api/getClips'
import { uniqueClips } from '~/common/clips'

const queryKey = (query: ClipQuery) => `${query.platform}:${query.channel}:${query.category || ''}`
// Twitch Helix caps views-sorted queries around 1,000 clips; below this threshold a finished range is complete.
const twitchViewsCapThreshold = 500
const scanDateFormatter = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' })

interface ScanState {
  browseCursors: Record<string, string | null>
  scanCursors: Record<string, string | null>
  counts: Record<string, number>
  capped: Record<string, boolean>
  progress: Record<string, number>
  browseFailures: Record<string, string>
  scanFailures: Record<string, string>
  deepSearch: boolean
}

function createScanState(deepSearch: boolean): ScanState {
  return {
    browseCursors: {},
    scanCursors: {},
    counts: {},
    capped: {},
    progress: {},
    browseFailures: {},
    scanFailures: {},
    deepSearch,
  }
}

function formatScanDate(cursor: string | null) {
  const match = cursor
    ? /^newest:(\d{1,16}):/.exec(cursor)
    : null
  return match
    ? scanDateFormatter.format(Number(match[1]))
    : undefined
}

function shouldHistoryScan(query: ClipQuery, state: ScanState) {
  const id = queryKey(query)
  if (!state.deepSearch || query.platform !== 'twitch' || query.sort === 'newest')
    return false
  return state.scanCursors[id] !== undefined || state.browseCursors[id] !== null || Boolean(state.capped[id])
}

function isChronologicalTwitch(query: ClipQuery, state: ScanState) {
  return query.platform === 'twitch' && (query.sort === 'newest' || shouldHistoryScan(query, state))
}

function getFailure(query: ClipQuery, state: ScanState) {
  const id = queryKey(query)
  return shouldHistoryScan(query, state)
    ? state.scanFailures[id]
    : state.browseFailures[id]
}

function getActiveCursor(query: ClipQuery, state: ScanState) {
  const id = queryKey(query)
  if (shouldHistoryScan(query, state)) {
    if (state.scanCursors[id] === undefined)
      state.scanCursors[id] = 'newest'
    return state.scanCursors[id]
  }
  return state.browseCursors[id]
}

function hasRemainingPages(queries: ClipQuery[], state: ScanState) {
  return queries.some((query) => {
    if (getFailure(query, state))
      return false
    const id = queryKey(query)
    if (shouldHistoryScan(query, state)) {
      const cursor = state.scanCursors[id]
      return cursor === undefined || Boolean(cursor)
    }
    return state.browseCursors[id] !== null
  })
}

function getActiveErrors(queries: ClipQuery[], state: ScanState) {
  return queries
    .map(query => getFailure(query, state))
    .filter((message): message is string => Boolean(message))
}

export function useClips(queries: ClipQuery[], deepSearch = false) {
  const [result, setResult] = useState<{ queries: ClipQuery[], clips: Clip[] }>({ queries, clips: [] })
  const [errors, setErrors] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState<{
    platforms: Platform[]
    progress?: number
    deepScanning?: boolean
    scanDate?: string
  }>({ platforms: [] })
  const stateRef = useRef<ScanState>(createScanState(deepSearch))
  const activeRef = useRef<AbortController | null>(null)

  const load = useCallback(
    async (reset = false, retry = false) => {
      if (!reset && activeRef.current)
        return
      activeRef.current?.abort()
      const controller = new AbortController()
      activeRef.current = controller
      if (reset) {
        stateRef.current = createScanState(stateRef.current.deepSearch)
        setHasMore(false)
        setErrors([])
      }
      const state = stateRef.current
      if (!reset && retry) {
        for (const query of queries) {
          const id = queryKey(query)
          if (shouldHistoryScan(query, state))
            delete state.scanFailures[id]
          else
            delete state.browseFailures[id]
        }
        setErrors(getActiveErrors(queries, state))
      }

      const targets = queries.filter(query => !getFailure(query, state) && getActiveCursor(query, state) !== null)
      const pending = new Map(targets.map(query => [
        queryKey(query),
        query.platform,
      ]))
      const deepScanning = targets.some(query => shouldHistoryScan(query, state))
      // Only track continuous % progress for Kick dated seeks or active chronological searches.
      const tracked = targets.some(query =>
        (query.platform === 'kick' && query.range.label !== 'All time')
        || (state.deepSearch && isChronologicalTwitch(query, state)),
      )
      const fractions = new Map(targets.map((query) => {
        const id = queryKey(query)
        return [
          id,
          state.deepSearch && isChronologicalTwitch(query, state)
            ? state.progress[id] || 0
            : 0,
        ]
      }))
      const averageProgress = () =>
        [
          ...fractions.values(),
        ].reduce((sum, value) => sum + value, 0) / targets.length * 100
      const initialScanDate = targets
        .map(query => isChronologicalTwitch(query, state)
          ? formatScanDate(getActiveCursor(query, state) || null)
          : undefined)
        .find(Boolean)

      function reportProgress(id: string, fraction: number, persist: boolean) {
        if (controller.signal.aborted || !tracked || !Number.isFinite(fraction))
          return
        const clamped = Math.max(fractions.get(id) || 0, Math.min(1, fraction))
        fractions.set(id, clamped)
        if (persist)
          state.progress[id] = clamped
        // eslint-disable-next-line react/set-state-in-effect -- Provider progress arrives asynchronously after page requests.
        setStatus(current => ({
          ...current,
          progress: averageProgress(),
        }))
      }

      setStatus({
        platforms: [
          ...new Set(pending.values()),
        ],
        progress: tracked && targets.length
          ? averageProgress()
          : undefined,
        deepScanning,
        scanDate: initialScanDate,
      })
      setLoading(targets.length > 0)

      await Promise.all(
        targets.map(async (query) => {
          const id = queryKey(query)
          const isDeepScan = shouldHistoryScan(query, state)
          const isChronological = isChronologicalTwitch(query, state)
          const isTrackedScan = state.deepSearch && isChronological
          const rawCursor = isDeepScan
            ? state.scanCursors[id]
            : state.browseCursors[id]
          const requestQuery: ClipQuery = isDeepScan
            ? {
                ...query,
                sort: 'newest',
                cursor: rawCursor === 'newest'
                  ? undefined
                  : rawCursor || undefined,
              }
            : {
                ...query,
                cursor: rawCursor || undefined,
              }
          try {
            const page = await getClips(
              requestQuery,
              controller.signal,
              fraction => reportProgress(id, fraction, isTrackedScan),
            )
            if (controller.signal.aborted)
              return
            const nextCursor = page.cursor === rawCursor
              ? null
              : page.cursor
            if (isDeepScan) {
              state.scanCursors[id] = nextCursor
            }
            else {
              state.counts[id] = (state.counts[id] || 0) + page.clips.length
              state.browseCursors[id] = nextCursor
              if (!nextCursor && query.platform === 'twitch' && query.sort !== 'newest' && state.counts[id] >= twitchViewsCapThreshold)
                state.capped[id] = true
            }
            if (isChronological) {
              const scanDate = formatScanDate(nextCursor)
              setStatus(current => ({ ...current, scanDate }))
            }
            if (page.clips.length) {
              setResult(previous => ({
                queries,
                clips: uniqueClips([
                  ...(previous.queries === queries
                    ? previous.clips
                    : []),
                  ...page.clips,
                ]),
              }))
            }
          }
          catch (error: unknown) {
            if (!controller.signal.aborted) {
              const message = `${query.platform} / ${query.channel}: ${error instanceof Error
                ? error.message
                : 'Could not load clips.'}`
              if (isDeepScan)
                state.scanFailures[id] = message
              else
                state.browseFailures[id] = message
            }
          }
          finally {
            if (!controller.signal.aborted) {
              const finished = isDeepScan
                ? state.scanCursors[id] === null
                : state.browseCursors[id] === null
              if (!isTrackedScan || finished)
                reportProgress(id, 1, isTrackedScan)
              pending.delete(id)
              setStatus(current => ({
                ...current,
                platforms: [
                  ...new Set(pending.values()),
                ],
              }))
              setErrors(getActiveErrors(queries, state))
            }
          }
        }),
      )
      if (controller.signal.aborted)
        return

      setResult(previous => previous.queries === queries
        ? previous
        : { queries, clips: [] })
      setHasMore(hasRemainingPages(queries, state))
      setLoading(false)
      activeRef.current = null
    },
    [queries],
  )

  useEffect(() => {
    void load(true)
    return () => activeRef.current?.abort()
  }, [load])

  useEffect(() => {
    const state = stateRef.current
    state.deepSearch = deepSearch
    setErrors(getActiveErrors(queries, state))
    if (deepSearch) {
      const canScan = queries.some((query) => {
        const id = queryKey(query)
        return shouldHistoryScan(query, state) && !state.scanFailures[id] && state.scanCursors[id] !== null
      })
      if (canScan)
        void load()
    }
    else {
      // Restore browse pagination state when leaving search; if browse never fetched page 1, load it now.
      const needsInitialBrowse = queries.some((query) => {
        const id = queryKey(query)
        return !state.browseFailures[id] && state.browseCursors[id] === undefined
      })
      if (needsInitialBrowse)
        void load()
      else
        setHasMore(hasRemainingPages(queries, state))
    }
  }, [deepSearch, queries, load])

  return {
    key: JSON.stringify(result.queries),
    requestKey: JSON.stringify(queries),
    clips: result.clips,
    refreshing: result.queries !== queries,
    errors,
    loading,
    hasMore,
    pendingPlatforms: status.platforms,
    progress: status.progress,
    deepScanning: Boolean(status.deepScanning),
    scanDate: status.scanDate,
    load,
    retry: () => load(false, true),
  }
}
