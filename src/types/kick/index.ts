export interface KickClip {
  id: string
  title: string
  created_at: string
  duration: number
  views: number
  thumbnail_url: string
  clip_url: string
  creator: { username: string } | null
  channel: { slug: string, username: string }
  category: { id: number, name: string } | null
}

export interface KickChannel {
  id: number
  slug: string
  user: { username: string, profile_pic?: string, profilePic?: string, bio?: string }
  verified?: boolean | { id: number }
}
