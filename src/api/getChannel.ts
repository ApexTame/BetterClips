import type { Platform } from '~/types'
import { getChannel as getKickChannel } from '~/api/kick/getChannel'
import { getChannel as getTwitchChannel } from '~/api/twitch/getChannel'

export function getChannel(platform: Platform, name: string, signal?: AbortSignal) {
  return platform === 'kick'
    ? getKickChannel(name, signal)
    : getTwitchChannel(name, signal)
}
