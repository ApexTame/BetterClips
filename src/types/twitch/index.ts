export interface TwitchChannel {
  id: string
  login: string
  displayName: string
  profileImageURL: string
  description?: string
  roles?: { isPartner: boolean }
}

interface TwitchApiClip {
  id: string
  title: string
  broadcaster_name: string
  creator_id: string
  creator_name: string
  game_id: string
  thumbnail_url: string
  view_count: number
  duration: number
  created_at: string
  url: string
}

export interface TwitchClipPage {
  data: TwitchApiClip[]
  pagination: { cursor?: string }
}
