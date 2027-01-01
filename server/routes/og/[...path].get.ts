import { serveOgImage } from '~~/server/lib/serveOgImage'

export default defineEventHandler((event) => {
  const match = getRouterParam(event, 'path')?.match(/^([^/]+)\/([\w-]+\.png)$/)
  return serveOgImage(event, match?.[1], match?.[2])
})
