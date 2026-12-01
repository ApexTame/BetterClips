import type { BrowsePage, ClipFilters, Navigate } from '~/types'
import { useCallback, useState } from 'react'
import { getDateRange } from '~/common/clips'
import { useKickNames } from '~/common/useKickNames'
import ChannelSearch from '~/components/ChannelSearch'
import ClipBrowser from '~/components/ClipBrowser'
import SiteHeader from '~/components/SiteHeader'
import Toast from '~/components/Toast'

export default function App() {
  const [page, setPage] = useState<BrowsePage>(() => {
    const channel = new URLSearchParams(location.search).get('channel') || ''
    return {
      channel,
      feed: channel ? 'discover' : 'search',
      game: null,
      seed: Math.floor(Math.random() * 0xFFFFFFFF),
    }
  })
  const [filters, setFilters] = useState<Omit<ClipFilters, 'kickName'>>(() => ({
    platform: 'all',
    range: getDateRange(),
    query: '',
    field: 'all',
    category: '',
    sort: 'views',
    list: false,
  }))
  const [notice, setNotice] = useState('')
  const { names: kickNames, ready, save: saveKickName } = useKickNames()

  const navigate = useCallback<Navigate>((feed, channel = '', game) => {
    const explore = feed === 'discover' && !channel && !game
    setPage({
      feed,
      channel,
      game: game || null,
      seed: Math.floor(Math.random() * 0xFFFFFFFF),
    })
    setFilters(previous => ({
      ...previous,
      query: '',
      category: '',
      platform: game ? 'twitch' : previous.platform,
      sort: explore
        ? 'random'
        : previous.sort === 'random'
          ? 'views'
          : previous.sort,
    }))
    const url = new URL(location.href)
    if (channel)
      url.searchParams.set('channel', channel)
    else url.searchParams.delete('channel')
    history.replaceState(null, '', url)
  }, [])
  const changeFilters = useCallback(({ kickName, ...changes }: Partial<ClipFilters>) => {
    if (kickName !== undefined) {
      void saveKickName(page.channel, kickName).then((saved) => {
        if (!saved)
          setNotice('Could not save the Kick username in this browser.')
      })
    }
    setFilters(previous => ({
      ...previous,
      ...changes,
    }))
  }, [page.channel, saveKickName])
  const dismissNotice = useCallback(() => setNotice(''), [])
  const search = (
    <ChannelSearch
      onSelect={name => navigate('discover', name)}
      onCategory={game => navigate('discover', '', game)}
    />
  )

  return (
    <>
      <SiteHeader
        page={page}
        search={search}
        onNavigate={navigate}
      />
      <main>
        {ready && (
          <ClipBrowser
            page={page}
            filters={{ ...filters, kickName: kickNames.get(page.channel.toLowerCase()) || '' }}
            onFilterChange={changeFilters}
            onNavigate={navigate}
            notify={setNotice}
            notice={notice}
          >
            {search}
          </ClipBrowser>
        )}
      </main>
      <Toast message={notice} onDismiss={dismissNotice} />
    </>
  )
}
