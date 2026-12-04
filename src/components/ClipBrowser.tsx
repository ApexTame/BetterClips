import type { ReactNode } from 'react'
import type { BrowsePage, ChangeFilters, Clip, ClipFilters, Navigate } from '~/types'
import { lazy, Suspense, useCallback } from 'react'
import { clipKey } from '~/common/clips'
import { useClipActions } from '~/common/useClipActions'
import { useClipFeed } from '~/common/useClipFeed'
import ChannelHeading from '~/components/ChannelHeading'
import ClipFeed from '~/components/ClipFeed'
import ClipToolbar from '~/components/ClipToolbar'
import FeedActions from '~/components/FeedActions'
import SearchProgress from '~/components/SearchProgress'

const ClipPlayer = lazy(() => import('~/components/ClipPlayer'))

export default function ClipBrowser({ page, filters, onFilterChange, onNavigate, notify, notice, children }: {
  page: BrowsePage
  filters: ClipFilters
  onFilterChange: ChangeFilters
  onNavigate: Navigate
  notify: (message: string) => void
  notice: string
  children: ReactNode
}) {
  const feed = useClipFeed(page, filters)
  const { results, loading, hasMore } = feed
  const { queue, setQueue, playback, setPlayback, downloading, play, enqueue, download, share, copyCreator } = useClipActions(notify)
  const current = playback.clips[playback.index]
  const busy = loading || feed.refreshing || feed.pending || (hasMore && (feed.searching || !results.length))
  const platforms = feed.pendingPlatforms.map(platform => platform === 'twitch'
    ? 'Twitch'
    : 'Kick').join(' and ')
  const watch = useCallback((clip: Clip) => {
    play(results, results.findIndex(item => clipKey(item) === clipKey(clip)))
  }, [results, play])
  const openChannel = useCallback((clip: Clip) => {
    onNavigate('discover', clip.channel.toLowerCase())
  }, [onNavigate])

  return (
    <>
      {page.feed === 'search'
        ? (
            <div className="search-page">
              {children}
              <p>Search a streamer or game on Twitch and Kick.</p>
            </div>
          )
        : (
            <>
              <div className="browse-heading">
                {page.channel
                  ? (
                      <ChannelHeading
                        key={`${page.channel}:${filters.platform}:${filters.kickName}`}
                        name={page.channel}
                        platform={filters.platform}
                        kickName={filters.kickName}
                      />
                    )
                  : <h1>{page.game?.name || 'Explore'}</h1>}
              </div>
              <ClipToolbar
                filters={filters}
                onChange={onFilterChange}
                categories={feed.categories}
                channel={page.channel}
                game={Boolean(page.game)}
              >
                <FeedActions clips={results} queue={queue} onPlay={play} onClearQueue={() => setQueue([])} />
              </ClipToolbar>
              {feed.errors.length > 0 && (
                <div className="feed-errors" role="status">
                  <span>{feed.errors.join(' · ')}</span>
                  <button type="button" disabled={loading} onClick={() => void feed.retry()}>Retry</button>
                </div>
              )}
              <div className="feed-progress">
                <SearchProgress
                  key={feed.requestKey}
                  active={loading || (feed.searching && hasMore)}
                  complete={!hasMore}
                  progress={feed.progress}
                  label={feed.deepScanning
                    ? feed.scanDate
                      ? `Scanning Twitch history (${feed.scanDate})`
                      : 'Scanning Twitch history'
                    : platforms
                      ? feed.scanDate && platforms === 'Twitch'
                        ? `Loading Twitch clips (${feed.scanDate})`
                        : `Loading ${platforms} clips`
                      : feed.searching ? 'Searching clips' : 'Loading clips'}
                />
              </div>
              <div className="clip-results" aria-busy={feed.refreshing} inert={feed.refreshing}>
                {results.length
                  ? (
                      <ClipFeed
                        key={feed.key}
                        clips={results}
                        list={filters.list}
                        downloading={downloading}
                        onPlay={watch}
                        onDownload={download}
                        onShare={share}
                        onCopyCreator={copyCreator}
                        onChannel={openChannel}
                        onQueue={enqueue}
                      />
                    )
                  : (
                      <div className="empty-state">
                        {!busy && (
                          <p>
                            No matching clips. Try another search or date range.
                          </p>
                        )}
                      </div>
                    )}
              </div>
              <div className="feed-bottom" ref={feed.endRef} />
            </>
          )}
      {current && (
        <Suspense fallback={<div className="toast" role="status">Opening player…</div>}>
          <ClipPlayer
            key={clipKey(current)}
            clip={current}
            position={`${playback.index + 1} / ${playback.clips.length}`}
            downloading={downloading}
            status={notice}
            hasPrevious={playback.index > 0}
            hasNext={playback.index < playback.clips.length - 1}
            onClose={() => play([])}
            onNext={() => setPlayback(previous => ({ ...previous, index: previous.index + 1 }))}
            onPrevious={() => setPlayback(previous => ({ ...previous, index: previous.index - 1 }))}
            onDownload={() => void download(current)}
            onShare={() => void share(current)}
          />
        </Suspense>
      )}
    </>
  )
}
