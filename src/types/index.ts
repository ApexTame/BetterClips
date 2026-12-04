export type Platform = 'twitch' | 'kick'
export type Feed = 'search' | 'discover'
export type Sort = 'random' | 'views' | 'newest' | 'oldest'
export type PlatformFilter = Platform | 'all'

export interface Game {
  id: string
  name: string
}

export interface BrowsePage {
  feed: Feed
  channel: string
  game: Game | null
  seed: number
}

export interface ClipFilters {
  platform: PlatformFilter
  range: DateRange
  query: string
  field: 'all' | 'title' | 'creator'
  category: string
  sort: Sort
  list: boolean
  kickName: string
}

export type Navigate = (feed: Feed, channel?: string, game?: Game) => void
export type ChangeFilters = (changes: Partial<ClipFilters>) => void

export interface Channel {
  id: string
  platform: Platform
  name: string
  login: string
  avatar: string
  bio?: string
  verified?: boolean
}

export type RecentChannel = Pick<Channel, 'login' | 'name' | 'avatar'> & { platform?: Platform }

export interface Clip {
  id: string
  platform: Platform
  title: string
  channel: string
  creator: string
  creatorLogin?: string
  category: string
  thumbnail: string
  views: number
  duration: number
  date: string
  url: string
  video?: string
}

export interface DateRange {
  from: string
  to: string
  label: string
}

export interface ClipPage {
  clips: Clip[]
  cursor: string | null
}

export interface ClipQuery {
  platform: Platform
  channel: string
  cursor?: string
  range: DateRange
  category?: string
  sort?: 'newest'
}
