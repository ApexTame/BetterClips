import type { Clip, ClipQuery, Platform } from '~/types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getClips } from '~/api/getClips'
import { uniqueClips } from '~/common/clips'

const queryKey = (query: ClipQuery) => `${query.platform}:${query.channel}:${query.category || ''}`

export function useClips(queries: ClipQuery[]) {
  const [result, setResult] = useState<{ queries: ClipQuery[], clips: Clip[] }>({ queries, clips: [] })
  const [errors, setErrors] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState<{ platforms: Platform[], progress?: number }>({ platforms: [] })
  const cursorsRef = useRef<Record<string, string | null>>({})
  const failuresRef = useRef<Record<string, string>>({})
  const activeRef = useRef<AbortController | null>(null)

  const load = useCallback(
    async (reset = false, retry = false) => {
      if (!reset && activeRef.current)
        return
      activeRef.current?.abort()
      const controller = new AbortController()
      activeRef.current = controller
      if (reset) {
        cursorsRef.current = {}
        setHasMore(false)
      }
      if (reset || retry) {
        failuresRef.current = {}
        setErrors([])
      }
      const targets = queries.filter(query => !failuresRef.current[queryKey(query)] && cursorsRef.current[queryKey(query)] !== null)
      const pending = new Map(targets.map(query => [
        queryKey(query),
        query.platform,
      ]))
      const dated = targets.some(query => query.platform === 'kick' && query.range.label !== 'All time')
      const fractions = new Map(targets.map(query => [
        queryKey(query),
        0,
      ]))
      function reportProgress(id: string, fraction: number) {
        if (controller.signal.aborted || !dated || !Number.isFinite(fraction))
          return
        fractions.set(id, Math.max(fractions.get(id) || 0, Math.min(1, fraction)))
        const progress = [
          ...fractions.values(),
        ].reduce((sum, value) => sum + value, 0) / targets.length * 100
        // eslint-disable-next-line react/set-state-in-effect -- Provider progress arrives asynchronously after page requests.
        setStatus(current => ({ ...current, progress }))
      }
      setStatus({
        platforms: [
          ...new Set(pending.values()),
        ],
        progress: dated ? 0 : undefined,
      })
      setLoading(targets.length > 0)

      await Promise.all(
        targets.map(async (query) => {
          const id = queryKey(query)
          try {
            const page = await getClips(
              { ...query, cursor: cursorsRef.current[id] || undefined },
              controller.signal,
              fraction => reportProgress(id, fraction),
            )
            if (controller.signal.aborted)
              return
            cursorsRef.current[id] = page.cursor === cursorsRef.current[id]
              ? null
              : page.cursor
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
              failuresRef.current[id] = `${query.platform} / ${query.channel}: ${error instanceof Error
                ? error.message
                : 'Could not load clips.'}`
            }
          }
          finally {
            if (!controller.signal.aborted) {
              reportProgress(id, 1)
              pending.delete(id)
              const platforms = [
                ...new Set(pending.values()),
              ]
              setStatus(current => ({ ...current, platforms }))
              setErrors(Object.values(failuresRef.current))
            }
          }
        }),
      )
      if (controller.signal.aborted)
        return

      setResult(previous => previous.queries === queries
        ? previous
        : { queries, clips: [] })
      setHasMore(Object.entries(cursorsRef.current)
        .some(([id, cursor]) => cursor && !failuresRef.current[id]))
      setLoading(false)
      activeRef.current = null
    },
    [queries],
  )

  useEffect(() => {
    void load(true)
    return () => activeRef.current?.abort()
  }, [load])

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
    load,
    retry: () => load(false, true),
  }
}
