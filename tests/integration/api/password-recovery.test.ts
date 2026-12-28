import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestDbSeeded, type TestDb } from '../helpers/db'

const state = vi.hoisted(() => ({ db: null as TestDb | null }))
vi.mock('hub:db', async () => {
  const schema = await import('../../../server/db/schema')
  return {
    schema,
    db: new Proxy({}, {
      get(_, key) {
        const db = state.db!.db
        const value = Reflect.get(db, key)
        return typeof value === 'function' ? value.bind(db) : value
      },
    }),
  }
})
import { issueRecovery, recoveryOrigin, redeemRecovery } from '../../../server/utils/passwordRecovery'

const origin = 'https://journal.example.test'
const encode = async (value: string) => 'test-only-hash:' + value
const send = vi.fn(async (_m: { to: string, subject: string, text: string }) => {})
const tokenFromMail = () => send.mock.calls[0]![0].text.match(/#token=([a-f0-9]{64})/)![1]!
const record = () => state.db!.sqlite.prepare('SELECT * FROM password_recovery WHERE user_id = 1').get() as any
const user = () => state.db!.sqlite.prepare('SELECT email, password, email_verified, access_role FROM users WHERE id = 1').get() as any

beforeEach(() => {
  state.db = createTestDbSeeded()
  send.mockClear()
})
afterEach(() => state.db?.sqlite.close())

describe('password recovery', () => {
  it('accepts only a configured HTTPS origin', () => {
    expect(recoveryOrigin(origin + '/')).toBe(origin)
    for (const invalid of ['', 'http://example.test', origin + '/path', origin + '?x', 'https://u:p@example.test']) {
      expect(recoveryOrigin(invalid)).toBeNull()
    }
  })

  it('sends only to the registered address, stores a hash, and leaves the account unchanged until redemption', async () => {
    await issueRecovery('unknown@example.test', origin, send)
    expect(send).not.toHaveBeenCalled()
    await issueRecovery('ADMIN@test.com', origin, send)
    expect(send.mock.calls[0]?.[0]).toMatchObject({ to: 'admin@test.com' })
    expect(send.mock.calls[0]?.[0].text).toContain(origin + '/reset-password#token=')
    expect(record().token_hash).not.toBe(tokenFromMail())
    expect(user().password).toBe('hashed_pw')
  })

  it('throttles concurrent requests and atomically consumes a token only once', async () => {
    await Promise.all([issueRecovery('admin@test.com', origin, send), issueRecovery('admin@test.com', origin, send)])
    expect(send).toHaveBeenCalledTimes(1)
    const token = tokenFromMail()
    const result = await Promise.all([redeemRecovery(token, 'new password 1', encode), redeemRecovery(token, 'new password 2', encode)])
    expect(result.filter(Boolean)).toHaveLength(1)
    expect(user().password).toBe('test-only-hash:new password ' + (result[0] ? '1' : '2'))
    expect(user().email_verified).toBe(0)
    expect(user().access_role).toBe('admin')
    expect(record().token_hash).toBeNull()
    expect(record().reset_at).toBeGreaterThan(0)
    expect(await redeemRecovery(token, 'cannot use twice', encode)).toBe(false)
  })

  it('invalidates old links after expiry, renewal, or a change of address', async () => {
    await issueRecovery('admin@test.com', origin, send)
    const token = tokenFromMail()
    state.db!.sqlite.exec('UPDATE password_recovery SET expires_at = 1, issued_at = 1')
    expect(await redeemRecovery(token, 'new password', encode)).toBe(false)
    send.mockClear()
    await issueRecovery('admin@test.com', origin, send)
    expect(await redeemRecovery(token, 'new password', encode)).toBe(false)
    state.db!.sqlite.exec("UPDATE users SET email = 'new@test.com' WHERE id = 1")
    expect(await redeemRecovery(tokenFromMail(), 'new password', encode)).toBe(false)
    expect(user().password).toBe('hashed_pw')
  })

  it('retires a token if delivery fails, without changing credentials', async () => {
    send.mockRejectedValueOnce(new Error('mailer unavailable'))
    await expect(issueRecovery('admin@test.com', origin, send)).rejects.toThrow('Password recovery delivery failed')
    expect(record().token_hash).toBeNull()
    expect(await redeemRecovery(tokenFromMail(), 'new password', encode)).toBe(false)
    expect(user().password).toBe('hashed_pw')
  })
})
