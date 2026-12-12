import { getRequestURL } from 'h3'
import { requireAdminSession } from '~~/server/utils/api'

export default defineEventHandler(async (event) => {
  const pathname = getRequestURL(event).pathname
  if (!/^\/(?:[a-z]{2}\/)?admin(?:\/|$)/i.test(pathname)) return

  await requireAdminSession(event)
})
