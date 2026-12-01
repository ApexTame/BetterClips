# Better Clips

Browse, watch, and download Twitch and Kick clips in one place. Built with React, TypeScript, SCSS, and Vite.

## Features

- Search channels and revisit recent searches.
- Browse Twitch, Kick, or both together, with different Kick usernames saved per channel in IndexedDB.
- Explore a rotating selection of channels with randomly ordered clips.
- Find older clips with date ranges and year presets.
- Filter by title, creator, or category and sort by views or date.
- Watch clips, queue a feed, share links, and download videos.
- Browse grid or list layouts with automatic loading and a virtualized feed.
- Switch between dark and light themes. Kick playback remembers volume and mute settings.

## Development

Requires Node.js 22.12 or newer and npm.

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Copy `.env.sample` to `.env`. For public Twitch history, register an application in the [Twitch developer console](https://dev.twitch.tv/console/apps) and replace the placeholders:

   ```dotenv
   TWITCH_CLIENT_ID=your-client-id
   TWITCH_CLIENT_SECRET=your-client-secret
   ```

   These credentials stay on the server. `.env` is ignored; `.env.sample` contains placeholders for the public repository. Kick browsing does not require them.

3. Start the app:

   ```sh
   npm run dev -- --port 5175
   ```

   Open `http://localhost:5175`. The same command serves the local Twitch API. Restart it after changing credentials.

Browsing and watching clips do not require visitors to sign in.

### Checks

```sh
npm run check
npm run format
npm run build
```

`check` runs TypeScript, ESLint, SCSS linting, and formatting checks. `format` fixes formatting. `build` writes the website to `dist`.

## Hosting

A public deployment needs both the static website and `/api/twitch/clips`, using the server-only handler at `src/api/twitch/getClips.server.ts`. Configure real credentials privately on the host. Visitors use the hosted API; someone hosting their own copy supplies their own credentials.

The Vite development server runs the handler locally. The static build and `npm run preview` do not provide a production API runtime.

## API limits

Search continues through available pages. Newest first requests clips chronologically; Twitch scans complete time windows backward because its API returns clips by views. Other sorting applies to loaded clips. Older Kick clips may take several pages to reach. Twitch limits results for large date ranges, so narrow the dates to search further. Undocumented platform endpoints can change or become unavailable.
