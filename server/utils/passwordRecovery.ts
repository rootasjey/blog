import { and, eq, exists, gt, isNull, lt, or, sql } from 'drizzle-orm'
import { db, schema } from 'hub:db'

const lifetime = 30 * 60_000
const cooldown = 2 * 60_000
const recovery = schema.password_recovery
const users = schema.users

function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

async function hashToken(token: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))))
}

export function recoveryOrigin(value: unknown): string | null {
  try {
    const url = new URL(String(value ?? ''))
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
    return url.origin
  } catch {
    return null
  }
}

export async function issueRecovery(
  email: string,
  origin: string,
  send: (message: { to: string, subject: string, text: string }) => Promise<unknown>,
) {
  // Resolve only exact addresses, or an unambiguous case-insensitive match for legacy accounts.
  const possible = await db.select({ id: users.id, email: users.email, language: users.language })
    .from(users).where(sql`${users.email} = ${email} COLLATE NOCASE`).limit(2)
  const user = possible.find(candidate => candidate.email === email) ?? (possible.length === 1 ? possible[0] : undefined)
  if (!user) return
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const now = Date.now()
  const tokenHash = await hashToken(token)
  const values = { email: user.email, token_hash: tokenHash, issued_at: now, expires_at: now + lifetime }
  const created = await db.insert(recovery).values({ user_id: user.id, ...values })
    .onConflictDoUpdate({
      target: recovery.user_id, set: values,
      setWhere: or(isNull(recovery.issued_at), lt(recovery.issued_at, now - cooldown)),
    }).returning({ id: recovery.user_id })
  if (!created.length) return
  const fr = user.language === 'fr'
  const link = `${origin}${fr ? '/fr' : ''}/reset-password#token=${token}`
  try {
    await send({
      to: user.email,
      subject: fr ? 'Réinitialisation de votre mot de passe' : 'Reset your password',
      text: fr
        ? `Choisissez un nouveau mot de passe : ${link}\n\nCe lien est valable 30 minutes et ne fonctionne qu’une fois. Si vous n’avez pas demandé cette réinitialisation, ignorez ce message.`
        : `Choose a new password: ${link}\n\nThis link is valid for 30 minutes and can only be used once. If you did not request a reset, ignore this message.`,
    })
  } catch {
    await db.update(recovery).set({ token_hash: null, expires_at: null })
      .where(and(eq(recovery.user_id, user.id), eq(recovery.token_hash, tokenHash))).run()
    throw new Error('Password recovery delivery failed')
  }
}

export async function redeemRecovery(token: string, password: string, encode: (password: string) => Promise<string>) {
  const tokenHash = await hashToken(token)
  const record = (await db.select({ id: recovery.user_id, email: recovery.email })
    .from(recovery).where(and(eq(recovery.token_hash, tokenHash), gt(recovery.expires_at, Date.now())))
    .limit(1))[0]
  if (!record?.email) return false
  const passwordHash = await encode(password)
  // The token check, password replacement and revocation trigger run in one SQL statement.
  const changed = await db.update(users).set({ password: passwordHash, updated_at: new Date().toISOString() })
    .where(and(eq(users.id, record.id), eq(users.email, record.email), exists(
      db.select({ id: recovery.user_id }).from(recovery).where(and(
        eq(recovery.user_id, record.id), eq(recovery.email, record.email),
        eq(recovery.token_hash, tokenHash), gt(recovery.expires_at, Date.now()),
      )),
    ))).returning({ id: users.id })
  return changed.length === 1
}
