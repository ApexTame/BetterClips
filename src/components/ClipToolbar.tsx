import type { ReactNode } from 'react'
import type { ChangeFilters, ClipFilters, Sort } from '~/types'
import { Search, SlidersHorizontal } from 'lucide-react'
import DatePicker from '~/components/DatePicker'
import PlatformSwitch from '~/components/PlatformSwitch'
import Menu from '~/components/ui/Menu'

export default function ClipToolbar({ filters, onChange, categories, channel, game, children }: {
  filters: ClipFilters
  onChange: ChangeFilters
  categories: string[]
  channel: string
  game: boolean
  children: ReactNode
}) {
  return (
    <div className="clip-toolbar">
      <div className="clip-search">
        <Search size={15} />
        <input
          aria-label="Search clips"
          placeholder={filters.field === 'title'
            ? 'Search titles…'
            : filters.field === 'creator'
              ? 'Search creators…'
              : 'Search titles or creators…'}
          value={filters.query}
          onChange={event => onChange({ query: event.target.value })}
        />
      </div>
      <DatePicker range={filters.range} onChange={range => onChange({ range })} />
      <div className="clip-actions">
        {!game && <PlatformSwitch value={filters.platform} onChange={platform => onChange({ platform })} />}
        <select
          aria-label="Sort loaded clips"
          value={filters.sort}
          onChange={event => onChange({ sort: event.target.value as Sort })}
        >
          {!channel && !game && <option value="random">Random</option>}
          <option value="views">Most viewed</option>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        <Menu label="Filters" icon={<SlidersHorizontal size={15} />} panelClassName="filter-options">
          <label>
            Category
            <select value={filters.category} onChange={event => onChange({ category: event.target.value })}>
              <option value="">All categories</option>
              {categories.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label>
            Search in
            <select
              value={filters.field}
              onChange={event => onChange({ field: event.target.value as ClipFilters['field'] })}
            >
              <option value="all">Title and creator</option>
              <option value="title">Title</option>
              <option value="creator">Creator</option>
            </select>
          </label>
          <label>
            Layout
            <select value={filters.list ? 'list' : 'grid'} onChange={event => onChange({ list: event.target.value === 'list' })}>
              <option value="grid">Grid</option>
              <option value="list">List</option>
            </select>
          </label>
          {channel && (
            <label>
              Different Kick username
              <input
                value={filters.kickName}
                placeholder={channel}
                onChange={event => onChange({
                  kickName: event.target.value.replace(/[^\w-]/g, '').slice(0, 40),
                })}
              />
            </label>
          )}
        </Menu>
        {children}
      </div>
    </div>
  )
}
