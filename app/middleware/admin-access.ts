import { localizedPath } from '~/utils/presentationPosts'

export default defineNuxtRouteMiddleware(async () => {
  if (import.meta.server) return

  try {
    await $fetch('/api/admin/access')
  } catch {
    const { $getLocale } = useI18n()
    return navigateTo(localizedPath('/', $getLocale()))
  }
})
