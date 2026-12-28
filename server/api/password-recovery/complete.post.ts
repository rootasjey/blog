import { z } from 'zod'
import { recoveryOrigin, redeemRecovery } from '~~/server/utils/passwordRecovery'

const bodySchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(8).max(128),
})

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!recoveryOrigin(useRuntimeConfig(event).public.passwordRecoveryOrigin)) throw createError({ statusCode: 404 })
  const { token, password } = await readValidatedBody(event, bodySchema.parse)
  if (!await redeemRecovery(token, password, hashPassword)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid or expired reset link' })
  }
  await clearUserSession(event)
  return { reset: true }
})
