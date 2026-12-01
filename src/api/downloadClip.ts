import type { Clip } from '~/types'
import { getClipVideo } from '~/api/twitch/getClipVideo'

export async function downloadClip(
  clip: Clip,
  signal: AbortSignal,
  progress: (value: string) => void,
) {
  const url = clip.video || (await getClipVideo(clip.id, signal))
  let blob: Blob
  if (!url.includes('.m3u8')) {
    const response = await fetch(url, { signal })
    if (!response.ok)
      throw new Error('The video could not be downloaded.')
    blob = await response.blob()
  }
  else {
    const [{ Parser }, { default: muxjs }] = await Promise.all([
      import('m3u8-parser'),
      import('mux.js'),
    ])
    const response = await fetch(url, { signal })
    if (!response.ok)
      throw new Error('The clip playlist is unavailable.')
    const parser = new Parser()
    parser.push(await response.text())
    parser.end()
    const { segments } = parser.manifest
    if (
      !segments?.length
      || segments.length > 100
      || segments.some(segment => segment.key || segment.map)
    ) {
      throw new Error('This clip format cannot be downloaded here. Open it on Kick.')
    }

    const parts: BlobPart[] = []
    const transmuxer = new muxjs.mp4.Transmuxer()
    let size = 0
    transmuxer.on('data', (segment) => {
      if (!parts.length)
        parts.push(new Uint8Array(segment.initSegment))
      parts.push(new Uint8Array(segment.data))
    })

    try {
      for (const [index, segment] of segments.entries()) {
        const range = segment.byterange
        const headers = range
          ? { Range: `bytes=${range.offset}-${range.offset + range.length - 1}` }
          : undefined
        const chunk = await fetch(new URL(segment.uri, url), { headers, signal })
        if (!chunk.ok || (range && chunk.status !== 206))
          throw new Error('A video segment could not be downloaded. Try again.')
        const bytes = new Uint8Array(await chunk.arrayBuffer())
        size += bytes.byteLength
        if (size > 150 * 1024 * 1024)
          throw new Error('This clip is too large to download in the browser.')
        transmuxer.push(bytes)
        transmuxer.flush()
        progress(`Downloading ${Math.round(((index + 1) / segments.length) * 100)}%`)
      }
    }
    finally {
      transmuxer.dispose()
    }
    if (!parts.length)
      throw new Error('The video could not be converted.')
    blob = new Blob(parts, { type: 'video/mp4' })
  }

  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = `${clip.platform}-${clip.id}.mp4`
  link.click()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}
