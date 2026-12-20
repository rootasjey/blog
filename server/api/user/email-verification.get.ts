import { eq } from 'drizzle-orm'
import { db, schema } from 'hub:db'

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  setHeader(event, 'Cache-Control', 'private, no-store')

  const account = await db.query.users.findFirst({
    where: eq(schema.users.id, user.id),
    columns: { email_verified: true },
  })
  if (!account) throw createError({ statusCode: 401, statusMessage: 'Session user no longer exists' })

  return { verified: account.email_verified }
})
