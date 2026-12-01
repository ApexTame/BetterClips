import { getChannels as getKickChannels } from '~/api/kick/getChannel'
import { getChannels as getTwitchChannels } from '~/api/twitch/getChannel'

export async function getChannels(query: string, signal?: AbortSignal) {
  const results = await Promise.allSettled([
    getTwitchChannels(query, signal),
    getKickChannels(query, signal),
  ])
  if (results.every(result => result.status === 'rejected'))
    throw new Error('Channel search is unavailable. Enter a username to search directly.')
  return results.flatMap(result => (result.status === 'fulfilled'
    ? result.value
    : []))
}
