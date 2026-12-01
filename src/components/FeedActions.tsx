import type { Clip } from '~/types'
import { ListVideo, MoreHorizontal } from 'lucide-react'
import Menu from '~/components/ui/Menu'

export default function FeedActions({ clips, queue, onPlay, onClearQueue }: {
  clips: Clip[]
  queue: Clip[]
  onPlay: (clips: Clip[]) => void
  onClearQueue: () => void
}) {
  return (
    <Menu label="Feed actions" icon={<MoreHorizontal size={19} />} iconOnly>
      <button type="button" disabled={!clips.length} onClick={() => onPlay(clips)}>
        <ListVideo size={15} />
        Watch feed
      </button>
      <button type="button" disabled={!queue.length} onClick={() => onPlay(queue)}>
        {`Watch queue (${queue.length})`}
      </button>
      {queue.length > 0 && <button type="button" onClick={onClearQueue}>Clear queue</button>}
    </Menu>
  )
}
