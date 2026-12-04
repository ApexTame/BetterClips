import type { Clip } from '~/types'
import { ArrowLeft, ArrowRight, Download, ExternalLink, Share2, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { formatDuration, formatViews } from '~/common/clips'
import Button from '~/components/ui/Button'

const KickPlayer = lazy(() => import('~/components/KickPlayer'))

interface Props {
  clip: Clip
  downloading: boolean
  status: string
  position: string
  hasPrevious: boolean
  hasNext: boolean
  onClose: () => void
  onNext: () => void
  onPrevious: () => void
  onDownload: () => void
  onShare: () => void
}

export default function ClipPlayer({
  clip,
  downloading,
  status,
  position,
  hasPrevious,
  hasNext,
  onClose,
  onNext,
  onPrevious,
  onDownload,
  onShare,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  const [closing, setClosing] = useState(false)
  const [frameLoaded, setFrameLoaded] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => {
      dialog?.close()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={`player-dialog${closing ? ' closing' : ''}`}
      aria-labelledby="clip-player-title"
      onCancel={(event) => {
        event.preventDefault()
        setClosing(true)
      }}
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget && event.animationName === 'player-close')
          onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current)
          setClosing(true)
      }}
    >
      <Button
        variant="icon"
        className="player-close"
        onClick={() => setClosing(true)}
        aria-label="Close player"
      >
        <X size={23} />
      </Button>
      <div className="player-video">
        {clip.platform === 'twitch'
          ? (
              <iframe
                title={clip.title}
                className={frameLoaded ? 'frame-loaded' : undefined}
                onLoad={() => setFrameLoaded(true)}
                src={`https://clips.twitch.tv/embed?clip=${encodeURIComponent(clip.id)}&parent=${location.hostname}&autoplay=true`}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
              />
            )
          : (
              <Suspense fallback={<div className="player-loading">Loading clip…</div>}>
                <KickPlayer
                  clip={clip}
                  onError={() => setMessage('Playback is unavailable. Open the original clip below.')}
                />
              </Suspense>
            )}
      </div>
      <div className="player-details">
        <div className="player-caption">
          <h2 id="clip-player-title">{clip.title}</h2>
          <div className="player-actions">
            <Button
              variant="icon"
              onClick={onShare}
              aria-label="Copy clip link"
              title="Copy clip link"
            >
              <Share2 size={16} />
            </Button>
            <Button
              variant="icon"
              disabled={downloading}
              onClick={onDownload}
              aria-label="Download clip"
              title="Download clip"
            >
              <Download size={16} />
            </Button>
            <a
              className="icon-button"
              href={clip.url}
              target="_blank"
              rel="noreferrer"
              aria-label="Open original clip"
              title="Open original clip"
            >
              <ExternalLink size={16} />
            </a>
          </div>
        </div>
        <p>{`${clip.channel} · ${clip.category} · ${formatViews(clip.views)} views · ${formatDuration(clip.duration)}`}</p>
        <p>{`Clipped by ${clip.creator || 'Unknown'} · ${new Date(clip.date).toLocaleString()}`}</p>
        {(message || status) && (
          <p className="player-message" role="status">
            {message || status}
          </p>
        )}
        <div className="player-navigation">
          <Button
            variant="icon"
            onClick={onPrevious}
            disabled={!hasPrevious}
            aria-label="Previous clip"
          >
            <ArrowLeft size={17} />
          </Button>
          <span>{position}</span>
          <Button
            variant="icon"
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Next clip"
          >
            <ArrowRight size={17} />
          </Button>
        </div>
      </div>
    </dialog>
  )
}
