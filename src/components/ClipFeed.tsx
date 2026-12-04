import type { Clip } from '~/types'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { memo, useLayoutEffect, useRef, useState } from 'react'
import { clipKey } from '~/common/clips'
import ClipCard from '~/components/ClipCard'

interface Props {
  clips: Clip[]
  list: boolean
  downloading: boolean
  onPlay: (clip: Clip) => void
  onDownload: (clip: Clip) => void
  onQueue: (clip: Clip) => void
  onShare: (clip: Clip) => void
  onCopyCreator: (creator: string) => Promise<boolean>
  onChannel: (clip: Clip) => void
}

const ClipFeed = memo(({ clips, list, downloading, ...actions }: Props) => {
  const rootRef = useRef<HTMLDivElement>(null)
  const previousClipsRef = useRef(clips)
  const [layout, setLayout] = useState({ columns: 4, width: 1200, offset: 0 })
  const columns = list ? 1 : layout.columns
  const cardWidth = (layout.width - (columns - 1) * 16) / columns
  const thumbnailWidth = list
    ? (innerWidth <= 480
        ? 115
        : 220)
    : cardWidth - 2
  // Fixed card bodies keep virtual rows the same height before and after mounting.
  const rowHeight = (list
    ? Math.max(thumbnailWidth * 9 / 16, 112)
    : thumbnailWidth * 9 / 16 + 112) + 24
  const virtualizer = useWindowVirtualizer<HTMLDivElement>({
    count: Math.ceil(clips.length / columns),
    estimateSize: () => rowHeight,
    overscan: 3,
    scrollMargin: layout.offset,
  })

  useLayoutEffect(() => {
    const root = rootRef.current!
    const update = () => {
      const bounds = root.getBoundingClientRect()
      const columns = Number(getComputedStyle(root).getPropertyValue('--clip-columns')) || 4
      const offset = bounds.top + window.scrollY
      setLayout(previous => previous.columns === columns && previous.width === bounds.width && previous.offset === offset
        ? previous
        : { columns, width: bounds.width, offset })
    }
    const observer = new ResizeObserver(update)
    observer.observe(root)
    if (root.parentElement)
      observer.observe(root.parentElement)
    update()
    return () => observer.disconnect()
  }, [list])

  useLayoutEffect(() => {
    virtualizer.measure()
  }, [
    rowHeight,
    virtualizer,
  ])

  useLayoutEffect(() => {
    const previous = previousClipsRef.current
    previousClipsRef.current = clips
    if (clips.length <= previous.length || window.scrollY <= layout.offset)
      return
    // A later provider page can sort ahead of the clip currently in view.
    const row = Math.floor((window.scrollY - layout.offset) / rowHeight)
    const anchor = previous[row * columns]
    if (!anchor)
      return
    const index = clips.findIndex(clip => clipKey(clip) === clipKey(anchor))
    if (index >= 0 && Math.floor(index / columns) !== row)
      virtualizer.scrollToOffset(window.scrollY + (Math.floor(index / columns) - row) * rowHeight)
  }, [
    clips,
    columns,
    layout.offset,
    rowHeight,
    virtualizer,
  ])

  return (
    <div
      className={`clip-feed ${list ? 'list-view' : ''}`}
      ref={rootRef}
      style={{
        height: virtualizer.getTotalSize(),
      }}
    >
      {virtualizer.getVirtualItems().map(row => (
        <div
          className="clip-row"
          key={row.key}
          style={{ height: rowHeight, transform: `translateY(${row.start - layout.offset}px)` }}
        >
          {clips.slice(row.index * columns, (row.index + 1) * columns).map(clip => (
            <ClipCard key={clipKey(clip)} clip={clip} downloading={downloading} {...actions} />
          ))}
        </div>
      ))}
    </div>
  )
})

export default ClipFeed
