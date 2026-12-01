import { databaseSetting } from '~/common/database'

interface PlayerVolume {
  volume: number
  muted: boolean
}

export async function getPlayerVolume(): Promise<PlayerVolume | undefined> {
  const value = await databaseSetting('player', 'volume')
  if (value && typeof value === 'object' && 'volume' in value && 'muted' in value
    && typeof value.volume === 'number' && Number.isFinite(value.volume)
    && value.volume >= 0 && value.volume <= 1 && typeof value.muted === 'boolean') {
    return { volume: value.volume, muted: value.muted }
  }
}

export function savePlayerVolume(value: PlayerVolume) {
  return databaseSetting('player', 'volume', value)
}
