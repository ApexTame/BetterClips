import { twitchQuery } from '~/api/twitch/request'

export async function getCategories(query: string, signal?: AbortSignal) {
  const result = await twitchQuery<{
    searchFor: { games: { items: { id: string, name: string }[] } }
  }>(
    `query Categories($query: String!) {
    searchFor(userQuery: $query, platform: "web", options: {targets: [{index: GAME}]}) {
      games { items { ... on Game { id name } } }
    }
  }`,
    { query },
    signal,
  )
  return result.searchFor.games.items.slice(0, 5)
}
