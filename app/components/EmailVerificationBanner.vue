<template>
  <section v-if="visible" class="verification-banner" :aria-label="$ts('emailBanner.title')">
    <div class="verification-banner-inner">
      <div class="verification-banner-message break-words">
        <p class="font-semibold">{{ $ts('emailBanner.title') }}</p>
        <p v-if="sentTo" role="status">{{ $ts('emailBanner.sent') }} <strong>{{ sentTo }}</strong></p>
        <p v-else-if="coolingDown" role="status">{{ $ts('emailBanner.recentlySent') }}</p>
        <p v-else>{{ $ts('emailBanner.description') }}</p>
        <p v-if="failed" class="verification-banner-error" role="alert">{{ $ts('emailBanner.failed') }}</p>
      </div>
      <button type="button" class="verification-banner-action" :disabled="sending || coolingDown" @click="send">
        {{ $ts(sending ? 'emailBanner.sending' : sentTo || coolingDown ? 'emailBanner.resend' : 'emailBanner.send') }}
      </button>
      <button type="button" class="verification-banner-close" :aria-label="$ts('emailBanner.dismiss')" @click="dismiss">
        <NIcon name="i-lucide-x" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
const { $ts } = useI18n()
const { user, session } = useUserSession()
const mounted = ref(false)
const identity = computed(() => user.value && session.value?.id ? `${user.value.id}:${session.value.id}` : '')
const dismissedSession = useLocalStorage('eneid:email-verification-dismissed', '', { initOnMounted: true })
const sending = ref(false)
const sentTo = ref('')
const failed = ref(false)
const resendWindow = useLocalStorage('eneid:email-verification-resend', { key: '', until: 0 }, { initOnMounted: true })
const clock = ref(Date.now())
const coolingDown = computed(() => resendWindow.value.key === identity.value && resendWindow.value.until > clock.value)
let timer: ReturnType<typeof setTimeout> | undefined

const { data, refresh } = useAsyncData('email-verification-status', async (_app, { signal }) => {
  const key = identity.value
  if (!key) return { key, verified: null }
  const status = await $fetch('/api/user/email-verification', { signal })
  return { key, verified: status.verified }
}, { server: false, watch: [identity, () => user.value?.email] })

const visible = computed(() => mounted.value && identity.value !== ''
  && dismissedSession.value !== identity.value
  && data.value?.key === identity.value && data.value.verified === false)

function dismiss() {
  dismissedSession.value = identity.value
}

function resetFeedback() {
  sentTo.value = ''
  failed.value = false
  sending.value = false
}

watch([identity, () => user.value?.email], resetFeedback)
watch([identity, resendWindow], () => {
  clearTimeout(timer)
  clock.value = Date.now()
  if (import.meta.client && coolingDown.value) {
    timer = setTimeout(() => { clock.value = Date.now() }, resendWindow.value.until - clock.value)
  }
})
onMounted(() => { mounted.value = true })
onBeforeUnmount(() => clearTimeout(timer))
useEventListener('focus', () => {
  if (identity.value) void refresh({ dedupe: 'defer' })
})

async function send() {
  if (!visible.value || sending.value || coolingDown.value) return
  const key = identity.value
  const email = user.value?.email
  const stillCurrent = () => identity.value === key && user.value?.email === email
  sending.value = true
  failed.value = false
  try {
    const response = await $fetch('/api/user/email-verification', { method: 'POST' })
    const result = 'data' in response ? response.data : undefined
    if (!stillCurrent()) return
    if (result?.verified) {
      await refresh()
      return
    }
    if (!result?.sent || !('email' in result) || typeof result.email !== 'string' || !result.email) {
      failed.value = true
      return
    }
    sentTo.value = result.email
    clock.value = Date.now()
    resendWindow.value = { key, until: clock.value + 60_000 }
  } catch {
    if (stillCurrent()) failed.value = true
  } finally {
    if (stillCurrent()) sending.value = false
  }
}
</script>

<style scoped>
@layer components {
.verification-banner {
  background: color-mix(in srgb, var(--site-color-accent) 9%, var(--site-color-surface));
  color: var(--site-color-text);
  border-bottom: 1px solid var(--site-color-border);
}

.verification-banner-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--site-space-2) var(--site-space-3);
  max-width: 72rem;
  margin-inline: auto;
  padding: var(--site-space-2) var(--site-space-4);
  font-size: .875rem;
  line-height: 1.4;
}

.verification-banner-action,
.verification-banner-close {
  min-height: 2.75rem;
  border-radius: var(--site-radius-control);
}

.verification-banner-action {
  grid-column: 1;
  grid-row: 2;
  justify-self: start;
  border: 1px solid currentColor;
  color: var(--site-color-accent);
  padding-inline: var(--site-space-3);
  font-weight: 600;
  text-align: start;
}

.verification-banner-action:disabled { opacity: .65; cursor: default; }
.verification-banner-error { font-weight: 600; }

.verification-banner-close {
  display: grid;
  place-items: center;
  min-width: 2.75rem;
  grid-column: 2;
  grid-row: 1;
  align-self: start;
}

.verification-banner button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }

@media (min-width: 42rem) {
  .verification-banner-inner { grid-template-columns: minmax(0, 1fr) auto auto; }
  .verification-banner-action { grid-column: 2; grid-row: 1; }
  .verification-banner-close { grid-column: 3; align-self: center; }
}
}
</style>
