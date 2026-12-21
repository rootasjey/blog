export type DomainSetup = {
  domain: string
  nameservers: [string, string]
}

export type DomainSetupStatus = 'ready' | 'waiting' | 'unavailable'

export type DomainSetupResponse =
  | { setup: null }
  | { setup: DomainSetup; status: DomainSetupStatus | null }
