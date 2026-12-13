import { consumeEmailVerificationToken } from '~~/server/utils/emailVerification'
import { apiError, apiSuccess } from '~~/server/utils/api'

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const token = typeof body?.token === 'string' ? body.token : ''
    if (!/^[a-f0-9]{64}$/i.test(token)) return apiError(event, 400, 'INVALID_TOKEN', 'The verification link is invalid or has already been used.')
    const result = await consumeEmailVerificationToken(token)
    if (result === 'expired') return apiError(event, 410, 'TOKEN_EXPIRED', 'The verification link has expired. Request a new one from your profile.')
    if (result === 'used') return apiError(event, 409, 'TOKEN_USED', 'This verification link has already been used.')
    if (result !== 'verified') return apiError(event, 400, 'INVALID_TOKEN', 'The verification link is invalid or no longer applies to this address.')
    return apiSuccess(event, { verified: true })
  } catch (error) {
    console.error('[API v1] POST /email/verify error:', error)
    return apiError(event, 500, 'INTERNAL_ERROR', 'Could not verify this email address')
  }
})
