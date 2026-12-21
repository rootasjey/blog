import { describe, expect, it, vi } from 'vitest'
import { checkDomainSetup, getDomainSetup } from '../../server/utils/domainSetup'
import type { DomainSetup } from '../../shared/types/domain-setup'

const setup: DomainSetup = { domain: 'example.fr', nameservers: ['one.ns.cloudflare.com', 'two.ns.cloudflare.com'] }
const ns = (data: string, name = 'example.fr.', type = 2) => ({ name, type, data })
const answer = (Answer: unknown[], Status = 0) => vi.fn<typeof fetch>().mockResolvedValue(Response.json({ Status, Answer }))

describe('domain setup', () => {
  it('only enables the guide with a domain and two distinct Cloudflare nameservers', () => {
    expect(getDomainSetup('EXAMPLE.FR.', 'one.ns.cloudflare.com, TWO.ns.cloudflare.com.')).toEqual(setup)
    expect(getDomainSetup('example.fr', '')).toBeNull()
    expect(getDomainSetup('https://example.fr', setup.nameservers.join(','))).toBeNull()
    expect(getDomainSetup('example.fr', 'one.ns.cloudflare.com, ONE.ns.cloudflare.com.')).toBeNull()
    expect(getDomainSetup('example.fr', 'one.ns.cloudflare.com, ns1.example.fr')).toBeNull()
  })

  it('recognizes both expected NS records regardless of case, trailing dot or order', async () => {
    const request = answer([ns('two.ns.cloudflare.com.'), ns('ONE.NS.CLOUDFLARE.COM')])
    expect(await checkDomainSetup(setup, request)).toBe('ready')
    expect(request).toHaveBeenCalledWith(
      new URL('https://cloudflare-dns.com/dns-query?name=example.fr&type=NS'),
      expect.objectContaining({ redirect: 'error' }),
    )
  })

  it('does not confirm mixed delegation, an alias, or records for another name', async () => {
    expect(await checkDomainSetup(setup, answer([ns(setup.nameservers[0]), ns(setup.nameservers[1]), ns('ns1.wixdns.net')]))).toBe('waiting')
    expect(await checkDomainSetup(setup, answer([ns(setup.nameservers[0]), ns(setup.nameservers[1], 'example.fr.', 5)]))).toBe('waiting')
    expect(await checkDomainSetup(setup, answer(setup.nameservers.map(name => ns(name, 'other.fr.'))))).toBe('waiting')
  })

  it('distinguishes DNS not ready from an unavailable resolver', async () => {
    expect(await checkDomainSetup(setup, answer([], 3))).toBe('waiting')
    expect(await checkDomainSetup(setup, answer([], 2))).toBe('unavailable')
    expect(await checkDomainSetup(setup, vi.fn<typeof fetch>().mockRejectedValue(new Error('timeout')))).toBe('unavailable')
  })
})
