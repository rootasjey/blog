import type { DomainSetup, DomainSetupStatus } from '~~/shared/types/domain-setup'

const normalize = (value: string) => value.trim().toLowerCase().replace(/\.$/, '')
const hostname = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

export function getDomainSetup(domain: string, nameservers: string): DomainSetup | null {
  const name = normalize(domain)
  const [first, second, ...rest] = nameservers.split(',').map(normalize)
  if (!hostname.test(name) || !first || !second || rest.length || first === second) return null
  if (![first, second].every(server => hostname.test(server) && server.endsWith('.ns.cloudflare.com'))) return null
  return { domain: name, nameservers: [first, second] }
}

export async function checkDomainSetup(setup: DomainSetup, request: typeof fetch = fetch): Promise<DomainSetupStatus> {
  const url = new URL('https://cloudflare-dns.com/dns-query')
  url.searchParams.set('name', setup.domain)
  url.searchParams.set('type', 'NS')

  try {
    const response = await request(url, {
      headers: { accept: 'application/dns-json' },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return 'unavailable'

    const result = await response.json() as { Status?: number; Answer?: unknown }
    if (result.Status === 3) return 'waiting'
    if (result.Status !== 0 || (result.Answer !== undefined && !Array.isArray(result.Answer))) return 'unavailable'

    const nameservers = new Set((result.Answer ?? []).flatMap((record: unknown) => {
      if (!record || typeof record !== 'object') return []
      const { name, type, data } = record as { name?: unknown; type?: unknown; data?: unknown }
      return type === 2 && typeof name === 'string' && normalize(name) === setup.domain && typeof data === 'string'
        ? [normalize(data)]
        : []
    }))
    return nameservers.size === 2 && setup.nameservers.every(server => nameservers.has(server)) ? 'ready' : 'waiting'
  } catch {
    return 'unavailable'
  }
}
