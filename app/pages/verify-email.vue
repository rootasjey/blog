<template>
  <main class="site-page min-h-screen px-4 py-16 sm:px-6">
    <section class="mx-auto max-w-3xl">
      <div class="mx-auto max-w-2xl text-center">
        <NIcon :name="icon" class="mx-auto mb-4 block text-2xl" :class="statusTone" aria-hidden="true" />
        <h1 class="text-2xl font-semibold sm:text-3xl">{{ title }}</h1>
        <p class="mx-auto mt-4 max-w-prose text-gray-600 dark:text-gray-300" role="status">{{ message }}</p>
        <NuxtLink
          :to="localizedPath('/profile', $getLocale())"
          class="mx-auto mt-7 flex w-fit rounded-lg bg-black px-5 py-3 text-sm font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black dark:bg-white dark:text-black dark:focus-visible:outline-white"
        >
          {{ $ts('pages.verifyEmail.backToProfile') }}
        </NuxtLink>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { localizedPath } from '~/utils/presentationPosts'

const { $ts, $getLocale } = useI18n()
const route = useRoute()
const status = ref<'loading' | 'success' | 'invalid' | 'expired' | 'used'>('loading')
const title = computed(() => $ts(`pages.verifyEmail.${status.value}Title`))
const message = computed(() => $ts(`pages.verifyEmail.${status.value}Message`))
const statusTone = computed(() => {
  if (status.value === 'success' || status.value === 'used') return 'text-green-600 dark:text-green-400'
  if (status.value === 'loading') return 'text-gray-500 dark:text-gray-400'
  return 'text-amber-600 dark:text-amber-400'
})
const icon = computed(() => ({
  loading: 'i-lucide-loader-circle',
  success: 'i-lucide-circle-check',
  invalid: 'i-lucide-circle-x',
  expired: 'i-lucide-clock-3',
  used: 'i-lucide-badge-check',
}[status.value]))
useHead({ title: `${$ts('pages.verifyEmail.title')} - ${$ts('seo.siteName')}` })

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : ''
  if (!token) {
    status.value = 'invalid'
    return
  }
  try {
    await $fetch('/api/email/verify', { method: 'POST', body: { token } })
    status.value = 'success'
    void refreshNuxtData('email-verification-status')
  } catch (error: any) {
    const code = error?.data?.error?.code
    status.value = code === 'TOKEN_EXPIRED' ? 'expired' : code === 'TOKEN_USED' ? 'used' : 'invalid'
  }
})
</script>
