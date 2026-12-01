import type { Clip } from '~/types'
import { useEffect, useEffectEvent, useRef } from 'react'
import videojs from 'video.js'
import { getPlayerVolume, savePlayerVolume } from '~/common/playerVolume'
import 'video.js/dist/video-js.css'

export default function KickPlayer({
  clip,
  onError,
}: {
  clip: Clip
  onError: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const failed = useEffectEvent(onError)

  useEffect(() => {
    if (!hostRef.current || !clip.video)
      return
    const element = document.createElement('video-js')
    hostRef.current.appendChild(element)
    const player = videojs(element, {
      controls: true,
      autoplay: false,
      bigPlayButton: false,
      playsinline: true,
      fill: true,
      responsive: true,
      poster: clip.thumbnail,
      sources: [
        {
          src: clip.video,
          type: clip.video.includes('.m3u8')
            ? 'application/x-mpegURL'
            : 'video/mp4',
        },
      ],
      html5: {
        vhs: { overrideNative: true },
      },
    })
    player.on('error', () => failed())
    let disposed = false
    player.ready(() => {
      void getPlayerVolume().then((saved) => {
        if (disposed)
          return
        if (saved) {
          player.volume(saved.volume)
          player.muted(saved.muted)
        }
        player.on('volumechange', () => {
          void savePlayerVolume({ volume: player.volume() ?? 1, muted: player.muted() ?? false })
        })
        player.hasStarted(true)
        void player.play()?.catch(() => {})
      })
    })
    return () => {
      disposed = true
      player.dispose()
    }
  }, [clip.id, clip.video, clip.thumbnail])

  return <div className="videojs-host" ref={hostRef} />
}
