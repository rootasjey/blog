import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { recoveryOrigin } from '~~/server/utils/passwordRecovery'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!recoveryOrigin(config.public.passwordRecoveryOrigin)) return
  const name = config.session.name || 'nuxt-session'
  if (!getCookie(event, name) && !getRequestHeader(event, `x-${name}-session`)) return
  const session = await getUserSession(event)
  if (!session.user) return
  const recovery = await db.query.password_recovery.findFirst({
    where: eq(schema.password_recovery.user_id, session.user.id),
    columns: { reset_at: true },
  })
  if (!recovery?.reset_at || Number(session.secure?.credentialCheckedAt ?? 0) > recovery.reset_at) return
  await clearUserSession(event)
  const path = getRequestURL(event).pathname
  if (!/^\/api\/(?:v1\/)?login\/?$/.test(path) && !path.startsWith('/api/password-recovery/') && !/^\/(?:[a-z]{2}\/)?(?:signin|forgot-password|reset-password)\/?$/.test(path)) {
    throw createError({ statusCode: 401, statusMessage: 'Please sign in again' })
  }
})
