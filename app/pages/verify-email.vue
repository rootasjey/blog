<template>
  <main class="site-page min-h-screen px-4 py-16">
    <section class="mx-auto max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm dark:border-gray-700 dark:bg-gray-900 sm:p-10">
      <NIcon :name="icon" class="mb-4 text-4xl" :class="status === 'success' ? 'text-green-600' : status === 'loading' ? 'text-gray-500' : 'text-amber-600'" aria-hidden="true" />
      <h1 class="text-2xl font-semibold">{{ title }}</h1>
      <p class="mt-3 text-gray-600 dark:text-gray-300" role="status">{{ message }}</p>
      <NuxtLink :to="localizedPath('/profile', $getLocale())" class="mt-7 inline-flex rounded-lg bg-black px-5 py-3 text-sm font-medium text-white dark:bg-white dark:text-black">
        {{ $ts('pages.verifyEmail.backToProfile') }}
      </NuxtLink>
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
  } catch (error: any) {
    const code = error?.data?.error?.code
    status.value = code === 'TOKEN_EXPIRED' ? 'expired' : code === 'TOKEN_USED' ? 'used' : 'invalid'
  }
})
</script>
