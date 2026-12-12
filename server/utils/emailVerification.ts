import { and, eq, exists, gt, isNull } from 'drizzle-orm'
import { db, schema } from 'hub:db'

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000

function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return hex(new Uint8Array(digest))
}

function runtimeEnv(event: any, name: string): string {
  const config = useRuntimeConfig(event) as any
  const binding = (globalThis as any).__env__?.[name] ?? (globalThis as any)[name]
  return String(config[name === 'RESEND_API_KEY' ? 'resendApiKey' : 'emailFrom'] || binding || process.env?.[name] || '').trim()
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

export async function sendEmailVerification(event: any, user: { id: number, email: string, name: string }, locale = 'en') {
  const apiKey = runtimeEnv(event, 'RESEND_API_KEY')
  const from = runtimeEnv(event, 'EMAIL_FROM')
  if (!apiKey || !from) throw createError({ statusCode: 503, statusMessage: 'Email delivery is not configured' })

  const tokenBytes = new Uint8Array(32)
  crypto.getRandomValues(tokenBytes)
  const token = hex(tokenBytes)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS).toISOString()
  const tokenHash = await hashToken(token)

  await db.delete(schema.email_verification_tokens)
    .where(eq(schema.email_verification_tokens.user_id, user.id))
    .run()
  await db.insert(schema.email_verification_tokens).values({
    user_id: user.id,
    email: user.email,
    token_hash: tokenHash,
    expires_at: expiresAt,
  }).run()

  const config = useRuntimeConfig(event) as any
  const siteUrl = String(config.public?.siteUrl || getRequestURL(event).origin).replace(/\/$/, '')
  const link = `${siteUrl}${locale === 'fr' ? '/fr' : ''}/verify-email?token=${encodeURIComponent(token)}`
  const french = locale === 'fr'
  const subject = french ? 'Confirmez votre adresse email' : 'Verify your email address'
  const greeting = french ? `Bonjour ${escapeHtml(user.name)},` : `Hello ${escapeHtml(user.name)},`
  const instruction = french
    ? 'Confirmez votre adresse email en cliquant sur le lien ci-dessous. Ce lien expire dans 24 heures.'
    : 'Confirm your email address using the link below. This link expires in 24 hours.'
  const action = french ? 'Confirmer mon adresse' : 'Verify my email'

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject,
        html: `<p>${greeting}</p><p>${instruction}</p><p><a href="${link}">${action}</a></p>`,
      }),
    })
    if (!response.ok) throw new Error(`Resend returned ${response.status}`)
  } catch (error) {
    await db.delete(schema.email_verification_tokens)
      .where(and(eq(schema.email_verification_tokens.user_id, user.id), eq(schema.email_verification_tokens.token_hash, tokenHash)))
      .run()
    throw error
  }
}

export async function consumeEmailVerificationToken(token: string) {
  const tokenHash = await hashToken(token)
  const record = await db.query.email_verification_tokens.findFirst({
    where: eq(schema.email_verification_tokens.token_hash, tokenHash),
  })
  if (!record) return 'invalid' as const
  if (record.used_at) return 'used' as const
  if (Date.parse(record.expires_at) <= Date.now()) return 'expired' as const

  const usedAt = new Date().toISOString()
  const consumed = await db.update(schema.email_verification_tokens)
    .set({ used_at: usedAt })
    .where(and(
      eq(schema.email_verification_tokens.id, record.id),
      eq(schema.email_verification_tokens.token_hash, tokenHash),
      isNull(schema.email_verification_tokens.used_at),
      gt(schema.email_verification_tokens.expires_at, usedAt),
      exists(db.select({ id: schema.users.id }).from(schema.users).where(and(
        eq(schema.users.id, record.user_id),
        eq(schema.users.email, record.email),
      ))),
    ))
    .returning({ user_id: schema.email_verification_tokens.user_id, email: schema.email_verification_tokens.email })
  if (!consumed.length) {
    const current = await db.query.email_verification_tokens.findFirst({
      where: eq(schema.email_verification_tokens.token_hash, tokenHash),
      columns: { used_at: true, expires_at: true },
    })
    if (!current) return 'invalid' as const
    if (current.used_at) return 'used' as const
    if (Date.parse(current.expires_at) <= Date.now()) return 'expired' as const
    return 'invalid' as const
  }
  return 'verified' as const
}
