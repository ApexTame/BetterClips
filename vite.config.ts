import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { getClips } from './src/api/twitch/getClips.server.ts'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'twitch-api',
      configureServer(server) {
        const env = loadEnv(server.config.mode, server.config.envDir, 'TWITCH_')
        server.middlewares.use(async (request, response, next) => {
          const url = new URL(request.url || '/', 'http://localhost')
          if (url.pathname !== '/api/twitch/clips')
            return next()
          if (request.method !== 'GET') {
            response.writeHead(405, { Allow: 'GET' })
            response.end()
            return
          }
          const controller = new AbortController()
          const abort = () => {
            if (!response.writableEnded)
              controller.abort()
          }
          response.on('close', abort)
          try {
            const result = await getClips({
              request: new Request(url, { signal: controller.signal }),
              env: {
                TWITCH_CLIENT_ID: env.TWITCH_CLIENT_ID || '',
                TWITCH_CLIENT_SECRET: env.TWITCH_CLIENT_SECRET || '',
              },
            })
            const body = await result.text()
            if (!response.destroyed) {
              response.writeHead(result.status, Object.fromEntries(result.headers))
              response.end(body)
            }
          }
          catch (error) {
            next(error)
          }
          finally {
            response.off('close', abort)
          }
        })
      },
    },
  ],
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
