import process from 'node:process'
import { getClips } from '../../src/api/twitch/getClips.server.js'

export function GET(request: Request) {
  return getClips({
    request,
    env: {
      TWITCH_CLIENT_ID: process.env.TWITCH_CLIENT_ID || '',
      TWITCH_CLIENT_SECRET: process.env.TWITCH_CLIENT_SECRET || '',
    },
  })
}
