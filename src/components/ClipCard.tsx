import type { Clip } from '~/types'
import { Download, Eye, ListPlus, MoreHorizontal, Play, Share2 } from 'lucide-react'
import { memo } from 'react'
import { formatDuration, formatViews } from '~/common/clips'
import ClipCreator from '~/components/ClipCreator'
import PlatformBadge from '~/components/PlatformBadge'
import Menu from '~/components/ui/Menu'

interface Props {
  clip: Clip
  downloading: boolean
  onPlay: (clip: Clip) => void
  onDownload: (clip: Clip) => void
  onQueue: (clip: Clip) => void
  onShare: (clip: Clip) => void
  onCopyCreator: (creator: string) => Promise<boolean>
  onChannel: (clip: Clip) => void
}

const ClipCard = memo(({
  clip,
  downloading,
  onPlay,
  onDownload,
  onQueue,
  onShare,
  onCopyCreator,
  onChannel,
}: Props) => {
  return (
    <article className="clip-card">
      <button
        type="button"
        className="clip-thumbnail"
        onClick={() => onPlay(clip)}
        aria-label={`Watch ${clip.title}`}
      >
        <img src={clip.thumbnail} alt="" loading="lazy" decoding="async" />
        <span className="clip-duration">{formatDuration(clip.duration)}</span>
        <PlatformBadge platform={clip.platform} iconOnly />
        <span className="play-overlay">
          <Play size={27} fill="currentColor" />
        </span>
      </button>
      <div className="clip-body">
        <div className="clip-stats">
          <span>
            <Eye size={12} />
            {formatViews(clip.views)}
            {' '}
            views
          </span>
          <time dateTime={clip.date} title={new Date(clip.date).toLocaleString()}>
            {new Date(clip.date).toLocaleDateString()}
          </time>
        </div>
        <div className="clip-heading">
          <button type="button" className="clip-title" onClick={() => onPlay(clip)} title={clip.title}>
            {clip.title}
          </button>
          <Menu label={`Actions for ${clip.title}`} icon={<MoreHorizontal size={17} />} iconOnly>
            <button type="button" onClick={() => onDownload(clip)} disabled={downloading}>
              <Download size={14} />
              {downloading ? 'Downloading…' : 'Download clip'}
            </button>
            <button type="button" onClick={() => onQueue(clip)}>
              <ListPlus size={15} />
              Add to queue
            </button>
            <button type="button" onClick={() => onShare(clip)}>
              <Share2 size={14} />
              Copy clip link
            </button>
          </Menu>
        </div>
        <div className="clip-meta">
          <button type="button" className="channel-name" onClick={() => onChannel(clip)}>
            {clip.channel}
          </button>
          {' · '}
          {clip.category}
        </div>
        <p className="clip-creator">
          <ClipCreator creator={clip.creator} login={clip.creatorLogin} onCopy={onCopyCreator} />
        </p>
      </div>
    </article>
  )
})

export default ClipCard
