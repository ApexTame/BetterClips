import type { Channel, Game, RecentChannel } from '~/types'
import { ArrowUpRight, Clock3, Search, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getChannels } from '~/api/getChannels'
import { getCategories } from '~/api/twitch/getCategories'
import { readStorage, writeStorage } from '~/common/storage'
import PlatformBadge from '~/components/PlatformBadge'
import SearchProgress from '~/components/SearchProgress'
import Button from '~/components/ui/Button'

export default function ChannelSearch({ onSelect, onCategory }: { onSelect: (name: string) => void, onCategory: (category: Game) => void }) {
  const [query, setQuery] = useState('')
  const [channels, setChannels] = useState<Channel[]>([])
  const [categories, setCategories] = useState<Game[]>([])
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState('')
  const [open, setOpen] = useState(false)
  const [recent, setRecent] = useState<RecentChannel[]>(() => readStorage('recent-channels', []))
  const inputRef = useRef<HTMLInputElement>(null)
  const recentMatches = recent.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()))
  const showRecent = open && query.length < 2 && recentMatches.length > 0
  const showSuggestions = open && query.length >= 2

  useEffect(() => {
    if (query.trim().length < 2)
      return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      Promise.all([
        getChannels(query, controller.signal),
        getCategories(query, controller.signal).catch(() => []),
      ])
        .then(([result, games]) => {
          if (controller.signal.aborted)
            return
          setChannels(result)
          setCategories(games)
          setMessage(result.length || games.length
            ? ''
            : 'No suggestions. Search the exact username below.')
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setMessage(error instanceof Error
              ? error.message
              : 'Could not search channels. Try again.')
          }
        })
        .finally(() => {
          if (!controller.signal.aborted)
            setSearching(false)
        })
    }, 250)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [query])

  function select(name: string, channel?: RecentChannel) {
    const next = [
      channel || { login: name, name, avatar: '' },
      ...recent.filter(item => item.login.toLowerCase() !== name.toLowerCase()),
    ].slice(0, 8)
    setRecent(next)
    writeStorage('recent-channels', next)
    onSelect(name)
    setQuery('')
    setSearching(false)
    setOpen(false)
    inputRef.current?.blur()
  }

  function updateQuery(value: string) {
    setQuery(value)
    setChannels([])
    setCategories([])
    setMessage('')
    setSearching(value.trim().length >= 2)
    setOpen(true)
  }

  function removeRecent(login?: string) {
    const next = login
      ? recent.filter(item => item.login !== login)
      : []
    setRecent(next)
    writeStorage('recent-channels', next)
  }

  return (
    <div
      className="channel-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setOpen(false)
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const name = query.trim()
          if (/^[\w-]{1,40}$/.test(name))
            select(name)
        }}
      >
        <Search size={18} />
        <input
          ref={inputRef}
          aria-label="Search channels on Twitch and Kick"
          placeholder="Find a streamer on Twitch or Kick…"
          value={query}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Escape')
              setOpen(false)
          }}
          onChange={event => updateQuery(event.target.value)}
        />
        {query
          ? (
              <Button
                variant="icon"
                aria-label="Clear channel search"
                onClick={() => updateQuery('')}
              >
                <X size={15} />
              </Button>
            )
          : (
              <kbd>↵</kbd>
            )}
      </form>
      <div className="search-results" hidden={!showRecent} inert={!showRecent}>
        <div className="search-results-heading">
          <span className="eyebrow">Recent channels</span>
          <button type="button" onClick={() => removeRecent()}>Clear</button>
        </div>
        {recentMatches.map(item => (
          <div className="recent-channel" key={item.login}>
            <button type="button" onClick={() => select(item.login, item)}>
              {item.avatar
                ? <img src={item.avatar} alt="" />
                : <Clock3 size={20} />}
              <span>{item.name}</span>
              {item.platform && <PlatformBadge platform={item.platform} />}
            </button>
            <Button variant="icon" aria-label={`Remove ${item.name} from recent searches`} onClick={() => removeRecent(item.login)}>
              <X size={14} />
            </Button>
          </div>
        ))}
      </div>
      <div className="search-results" hidden={!showSuggestions} inert={!showSuggestions}>
        <SearchProgress key={query} active={showSuggestions && searching} label="Searching channels" />
        <span className="eyebrow">Channels</span>
        {channels.map(channel => (
          <button
            type="button"
            key={`${channel.platform}:${channel.id}`}
            onClick={() => select(channel.login, channel)}
          >
            {channel.avatar
              ? <img src={channel.avatar} alt="" />
              : <UserRound className="avatar-placeholder" size={28} />}
            <span>{channel.name}</span>
            <PlatformBadge platform={channel.platform} />
          </button>
        ))}
        {categories.length > 0 && <span className="eyebrow">Twitch categories</span>}
        {categories.map(category => (
          <button
            type="button"
            key={category.id}
            onClick={() => {
              onCategory(category)
              setQuery('')
              setSearching(false)
              setOpen(false)
            }}
          >
            <Search size={17} />
            <span>{category.name}</span>
            <ArrowUpRight size={14} />
          </button>
        ))}
        {message && <p role="status">{message}</p>}
        {/^[\w-]{1,40}$/.test(query.trim()) && (
          <button type="button" className="exact-search" onClick={() => select(query.trim())}>
            Find “
            {query.trim()}
            ” on both platforms
            <ArrowUpRight size={16} />
          </button>
        )}
      </div>
    </div>
  )
}
