import { twitchQuery } from '~/api/twitch/request'

export async function getClipVideo(id: string, signal?: AbortSignal): Promise<string> {
  const { clip } = await twitchQuery<{
    clip: {
      videoQualities: { sourceURL: string }[]
      playbackAccessToken: { signature: string, value: string }
    } | null
  }>(
    `query Video($id: ID!) {
    clip(slug: $id) {
      videoQualities { sourceURL }
      playbackAccessToken(params: {platform: "web", playerBackend: "mediaplayer", playerType: "embed"}) {
        signature value
      }
    }
  }`,
    { id },
    signal,
  )

  if (!clip?.videoQualities[0])
    throw new Error('Direct video is unavailable. Open the clip on Twitch.')

  const url = new URL(clip.videoQualities[0].sourceURL)
  url.searchParams.set('sig', clip.playbackAccessToken.signature)
  url.searchParams.set('token', clip.playbackAccessToken.value)
  return url.href
}
