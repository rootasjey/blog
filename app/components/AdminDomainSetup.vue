<template>
  <section v-if="setup" class="domain-setup" aria-labelledby="domain-setup-title">
    <h2 id="domain-setup-title">{{ label('title') }}</h2>
    <p>{{ label('intro', { domain: setup.domain }) }}</p>

    <ol>
      <li>
        <a href="https://manage.wix.com/account/domains" target="_blank" rel="noopener noreferrer">
          {{ label('wixLink') }}
        </a>
        <p>{{ label('wixSteps', { domain: setup.domain }) }}</p>
      </li>
      <li>
        <p>{{ label('paste') }}</p>
        <div v-for="(server, index) in setup.nameservers" :key="server" class="domain-setup-server">
          <code>{{ server }}</code>
          <button type="button" class="domain-setup-button" @click="copy(server, index + 1)">
            {{ label('copy', { number: index + 1 }) }}
          </button>
        </div>
        <p v-if="copyMessage" role="status">{{ copyMessage }}</p>
      </li>
      <li>
        <p>{{ label('verify') }}</p>
        <button type="button" class="domain-setup-button" :disabled="checking" @click="verify">
          {{ label(checking ? 'checking' : 'check') }}
        </button>
        <p v-if="status" role="status">{{ label(status) }}</p>
      </li>
    </ol>
    <p class="domain-setup-note">{{ label('note') }}</p>
  </section>
</template>

<script setup lang="ts">
import type { DomainSetupResponse, DomainSetupStatus } from '~~/shared/types/domain-setup'

const { $ts } = useI18n()
const label = (name: string, params?: Record<string, string | number>) => $ts(`pages.admin.domainSetup.${name}`, params)
const { data } = useFetch<DomainSetupResponse>('/api/admin/domain-setup', { server: false, lazy: true })
const setup = computed(() => data.value?.setup ?? null)
const copyMessage = ref('')
const status = ref<DomainSetupStatus | null>(null)
const checking = ref(false)

async function copy(server: string, number: number) {
  try {
    await navigator.clipboard.writeText(server)
    copyMessage.value = label('copied', { number })
  } catch {
    copyMessage.value = label('copyFailed')
  }
}

async function verify() {
  if (checking.value) return
  checking.value = true
  status.value = null
  try {
    const result = await $fetch<DomainSetupResponse>('/api/admin/domain-setup', { query: { check: '1' } })
    status.value = result.setup ? result.status ?? 'unavailable' : 'unavailable'
  } catch {
    status.value = 'unavailable'
  } finally {
    checking.value = false
  }
}
</script>

<style scoped>
.domain-setup {
  border: 1px solid var(--site-color-border, currentColor);
  margin-block-start: 2rem;
  border-radius: 0.875rem;
  padding: clamp(1rem, 3vw, 1.5rem);
}
.domain-setup h2 { margin: 0 0 0.5rem; font-size: 1.3rem; }
.domain-setup ol { display: grid; gap: 1.25rem; padding-inline-start: 1.4rem; margin-block: 1.25rem; }
.domain-setup li::marker { font-weight: 700; }
.domain-setup li p { margin-block: 0.35rem; }
.domain-setup a { text-decoration: underline; font-weight: 600; }
.domain-setup-server { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; margin-block: 0.5rem; }
.domain-setup-server code { overflow-wrap: anywhere; user-select: all; }
.domain-setup-button { border: 1px solid; border-radius: 0.5rem; padding: 0.375rem 0.7rem; font: inherit; }
.domain-setup-button:not(:disabled) { cursor: pointer; }
.domain-setup-button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.domain-setup-note { font-size: 0.9rem; }
</style>
