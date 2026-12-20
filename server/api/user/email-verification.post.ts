import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { sendEmailVerification } from '~~/server/utils/emailVerification'
import { apiError, apiSuccess, requireCurrentUserSession } from '~~/server/utils/api'

export default defineEventHandler(async (event) => {
  const session = await requireCurrentUserSession(event)
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, session.user.id) })
  if (!user) return apiError(event, 404, 'NOT_FOUND', 'User not found')
  if (user.email_verified) return apiSuccess(event, { sent: false, verified: true })

  try {
    await sendEmailVerification(event, { id: user.id, email: user.email, name: user.name }, user.language)
    return apiSuccess(event, { sent: true, verified: false, email: user.email })
  } catch (error) {
    console.error('Email verification delivery failed:', error)
    return apiError(event, 503, 'EMAIL_UNAVAILABLE', 'Email verification could not be sent. Check the email service configuration and try again.')
  }
})
