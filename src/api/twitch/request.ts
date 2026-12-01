const clientId = 'kimne78kx3ncx6brgo4mv6wki5h1ko'

export async function twitchQuery<T>(
  query: string,
  variables: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-ID': clientId, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: signal
      ? AbortSignal.any([
          signal,
          AbortSignal.timeout(15_000),
        ])
      : AbortSignal.timeout(15_000),
  })
  const result = (await response.json()) as { data: T, errors?: { message: string }[] }
  if (!response.ok || result.errors?.length)
    throw new Error('Twitch could not complete this request. Try again shortly.')
  return result.data
}
