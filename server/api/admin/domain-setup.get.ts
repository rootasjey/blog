import { requireAdminSession } from '~~/server/utils/api'
import { checkDomainSetup, getDomainSetup } from '~~/server/utils/domainSetup'
import type { DomainSetupResponse } from '~~/shared/types/domain-setup'

export default defineEventHandler(async (event): Promise<DomainSetupResponse> => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  await requireAdminSession(event)

  const { domainSetupDomain, domainSetupNameservers } = useRuntimeConfig(event)
  const setup = getDomainSetup(domainSetupDomain, domainSetupNameservers)
  if (!setup) return { setup: null }

  return { setup, status: getQuery(event).check === '1' ? await checkDomainSetup(setup) : null }
})
