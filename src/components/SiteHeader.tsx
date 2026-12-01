import type { ReactNode } from 'react'
import type { BrowsePage, Feed, Navigate } from '~/types'
import { Clapperboard, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { readStorage, writeStorage } from '~/common/storage'
import Button from '~/components/ui/Button'

const tabs: { id: Feed, label: string }[] = [
  { id: 'search', label: 'Search' },
  { id: 'discover', label: 'Explore' },
]

function ThemeToggle() {
  const [light, setLight] = useState(() => readStorage<string>('theme', 'dark') === 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark'
  }, [light])
  return (
    <Button
      variant="icon"
      className="theme-toggle"
      aria-label={light ? 'Use dark theme' : 'Use light theme'}
      onClick={() => {
        setLight(!light)
        writeStorage('theme', light ? 'dark' : 'light')
      }}
    >
      {light
        ? <Moon size={17} />
        : <Sun size={17} />}
    </Button>
  )
}

export default function SiteHeader({ page, search, onNavigate }: {
  page: BrowsePage
  search: ReactNode
  onNavigate: Navigate
}) {
  return (
    <>
      <header className="site-header">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            onNavigate('search')
          }}
        >
          <Clapperboard size={22} />
          Better Clips
        </a>
        <div className="header-search">{page.feed !== 'search' && search}</div>
        <ThemeToggle />
      </header>
      {!page.channel && !page.game && (
        <nav className="feed-nav" aria-label="Browse clips">
          {tabs.map(tab => (
            <button
              type="button"
              key={tab.id}
              aria-current={page.feed === tab.id
                ? 'page'
                : undefined}
              onClick={() => onNavigate(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}
    </>
  )
}
