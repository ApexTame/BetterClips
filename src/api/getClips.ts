import type { ClipQuery } from '~/types'
import { getClips as getKickClips } from '~/api/kick/getClips'
import { getClips as getTwitchClips } from '~/api/twitch/getClips'

export function getClips(query: ClipQuery, signal?: AbortSignal, onProgress?: (fraction: number) => void) {
  return query.platform === 'kick'
    ? getKickClips(query, signal, onProgress)
    : getTwitchClips(query, signal, onProgress)
}
