import type { Clip } from '~/types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { uniqueClips } from '~/common/clips'

export function useClipActions(notify: (message: string) => void) {
  const [queue, setQueue] = useState<Clip[]>([])
  const [playback, setPlayback] = useState({ clips: [] as Clip[], index: 0 })
  const [downloading, setDownloading] = useState(false)
  const downloadRef = useRef<AbortController | null>(null)

  useEffect(() => () => downloadRef.current?.abort(), [])

  const play = useCallback((clips: Clip[], index = 0) => {
    setPlayback({ clips, index })
  }, [])

  const enqueue = useCallback((clip: Clip) => {
    setQueue(previous => uniqueClips([...previous, clip]))
    notify('Added to queue.')
  }, [notify])

  const download = useCallback(async (clip: Clip) => {
    if (downloadRef.current)
      return
    const controller = new AbortController()
    downloadRef.current = controller
    setDownloading(true)
    notify('Preparing download…')
    try {
      const { downloadClip } = await import('~/api/downloadClip')
      await downloadClip(clip, controller.signal, notify)
      if (!controller.signal.aborted)
        notify('Download ready.')
    }
    catch (error) {
      if (!controller.signal.aborted) {
        notify(error instanceof Error
          ? error.message
          : 'Download failed.')
      }
    }
    finally {
      downloadRef.current = null
      if (!controller.signal.aborted)
        setDownloading(false)
    }
  }, [notify])

  const share = useCallback(async (clip: Clip) => {
    try {
      await navigator.clipboard.writeText(clip.url)
      notify('Clip link copied.')
    }
    catch {
      notify('Could not copy the link. Open the original clip in the player.')
    }
  }, [notify])

  return {
    queue,
    setQueue,
    playback,
    setPlayback,
    downloading,
    play,
    enqueue,
    download,
    share,
  }
}
