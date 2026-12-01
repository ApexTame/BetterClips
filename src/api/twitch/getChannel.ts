import type { Channel } from '~/types'
import type { TwitchChannel } from '~/types/twitch'
import { twitchQuery } from '~/api/twitch/request'

export async function getChannel(name: string, signal?: AbortSignal): Promise<Channel> {
  const { user } = await twitchQuery<{ user: TwitchChannel | null }>(
    `query Channel($name: String!) { user(login: $name) { id login displayName description roles { isPartner } profileImageURL(width: 70) } }`,
    { name },
    signal,
  )
  if (!user)
    throw new Error(`No Twitch channel named ${name} was found.`)
  return {
    id: user.id,
    platform: 'twitch',
    login: user.login,
    name: user.displayName,
    avatar: user.profileImageURL,
    bio: user.description,
    verified: Boolean(user.roles?.isPartner),
  }
}

export async function getChannels(query: string, signal?: AbortSignal): Promise<Channel[]> {
  const result = await twitchQuery<{ searchFor: { channels: { items: TwitchChannel[] } } }>(
    `query Search($query: String!) {
      searchFor(userQuery: $query, platform: "web", options: {targets: [{index: CHANNEL}]}) {
        channels { items { ... on User { id login displayName profileImageURL(width: 70) } } }
      }
    }`,
    { query },
    signal,
  )
  return result.searchFor.channels.items.slice(0, 5).map(channel => ({
    id: channel.id,
    platform: 'twitch',
    login: channel.login,
    name: channel.displayName,
    avatar: channel.profileImageURL,
  }))
}
