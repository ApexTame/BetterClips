import type { Channel } from '~/types'
import type { KickChannel } from '~/types/kick'
import { request } from '~/api/request'

export async function getChannel(name: string, signal?: AbortSignal): Promise<Channel> {
  const channel = await request<KickChannel>(
    `https://kick.com/api/v2/channels/${encodeURIComponent(name)}`,
    signal,
  )
  return {
    id: String(channel.id),
    platform: 'kick',
    login: channel.slug,
    name: channel.user.username,
    avatar: channel.user.profile_pic || channel.user.profilePic || '',
    bio: channel.user.bio,
    verified: Boolean(channel.verified),
  }
}

export async function getChannels(query: string, signal?: AbortSignal): Promise<Channel[]> {
  const result = await request<{ channels: KickChannel[] }>(
    `https://kick.com/api/search?searched_word=${encodeURIComponent(query)}`,
    signal,
  )
  return result.channels.slice(0, 5).map(channel => ({
    id: String(channel.id),
    platform: 'kick',
    login: channel.slug,
    name: channel.user.username,
    avatar: channel.user.profilePic || channel.user.profile_pic || '',
  }))
}
