import { z } from 'zod'
import { issueRecovery, recoveryOrigin } from '~~/server/utils/passwordRecovery'

const bodySchema = z.object({ email: z.string().trim().max(254).pipe(z.email()) })

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const config = useRuntimeConfig(event)
  const origin = recoveryOrigin(config.public.passwordRecoveryOrigin)
  if (!origin) throw createError({ statusCode: 404 })
  const { email } = await readValidatedBody(event, bodySchema.parse)
  const bindings = globalThis as any
  const binding = bindings.__env__?.EMAIL ?? bindings.EMAIL
  const rateLimiter = bindings.__env__?.PASSWORD_RECOVERY_RATE_LIMIT
  if (bindings.__env__ && typeof rateLimiter?.limit !== 'function') {
    throw createError({ statusCode: 503, statusMessage: 'Password recovery is not available' })
  }
  if (rateLimiter) {
    // At this public endpoint we have no authenticated identity. Only the edge-supplied IP
    // is used; local/test delivery continues to use the database's per-recipient cooldown.
    const client = getRequestHeader(event, 'cf-connecting-ip') || 'unknown'
    const { success } = await rateLimiter.limit({ key: client })
    if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many recovery requests' })
  }
  const from = String(bindings.__env__?.EMAIL_FROM ?? bindings.EMAIL_FROM ?? (process.env.EMAIL_FROM || config.emailFrom)).trim()
  if (!from || typeof binding?.send !== 'function') {
    throw createError({ statusCode: 503, statusMessage: 'Password recovery is not available' })
  }
  const delivery = issueRecovery(email, origin, message => binding.send({ from, ...message }))
    .catch(() => console.error('Password recovery request could not be completed'))
  if (typeof event.waitUntil === 'function') event.waitUntil(delivery)
  else await delivery
  return { accepted: true }
})
