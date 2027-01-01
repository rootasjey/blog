import { serveOgImage } from '~~/server/lib/serveOgImage'

export default defineEventHandler(event =>
  serveOgImage(event, getRouterParam(event, 'type'), getRouterParam(event, 'slug'))
)
