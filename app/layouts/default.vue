<template>
  <slot v-if="showCarnet" />
  <LazyGastronomieCarnet v-else-if="showStaticCarnet" static-page>
    <div v-if="showPublicCarnet" class="site-shell carnet-public" data-blog-theme="gastronomie"><slot /></div>
    <slot v-else />
  </LazyGastronomieCarnet>
  <div v-else :data-blog-theme="blogTheme" class="min-h-screen flex flex-col font-text site-shell" :data-site-profile="profile.id" :class="{ 'site-edit-mode-active': isContentEditMode }">
    <EmailVerificationBanner />
    <header
      class="site-banner relative z-10"
      :class="{ 'site-banner--hidden': isScrolled && isScrollingDown }"
      role="banner"
    >
      <AppHeader />
    </header>
    <PublicPageEditContextMenu :is-admin="isAdmin" :is-edit-mode="isContentEditMode" />
    <main class="flex-1 pb-20 md:pb-0">
      <slot />
    </main>
    <BottomPageBlur />
    <AppFooter class="hidden md:block" />
    <MobileBottomNav class="lg:hidden" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { localizedPath } from '~/utils/presentationPosts'
import { getPublicPostEditIdentifier, PUBLIC_PAGE_EDIT_REQUEST_EVENT, type PublicPageEditTarget } from '~/utils/publicPageEditRequests'
import profile from '#site-profile'

import useSiteSettings from '~/composables/useSiteSettings'
import { resolveBlogTheme } from '~~/shared/blog-theme'

const { settings } = await useSiteSettings()
const blogTheme = computed(() => resolveBlogTheme(profile.id, settings.value?.blogTheme))
const route = useRoute()
const showCarnet = computed(() => profile.features.recipes && blogTheme.value === 'gastronomie' && /^\/(fr\/?)?$/.test(route.path))
const showPublicCarnet = computed(() => {
  if (!profile.features.recipes || blogTheme.value !== 'gastronomie') return false
  if (/^\/(fr\/|en\/)?posts\/?$/.test(route.path) && isAdmin.value) return false
  return /^\/(fr\/|en\/)?(posts(?:\/(?!edit\/)[^/]+)?|credits|search|tags|authors(?:\/[^/]+)?|recommendations)\/?$/.test(route.path)
})
const showStaticCarnet = computed(() => profile.features.recipes && blogTheme.value === 'gastronomie' && (/^\/(fr\/)?(about|contact)\/?$/.test(route.path) || showPublicCarnet.value))
provide('showCarnet', showCarnet)
provide('showPublicCarnet', showPublicCarnet)

const { user, loggedIn } = useUserSession()
const siteEditMode = usePublicPageEditMode()
const isAdmin = computed(() => !!(loggedIn.value && user.value?.role === 'admin'))
const isContentEditMode = computed(() => !!(loggedIn.value && user.value?.role === 'admin' && siteEditMode.value))
const { isScrolled, isScrollingDown } = useHeaderScroll()
const { $getLocale } = useI18n()
const router = useRouter()
useEditModeGridCursor(isContentEditMode)

function onPublicPageEditRequest(event: Event) {
  if (!isContentEditMode.value) return

  const target = (event as CustomEvent<PublicPageEditTarget>).detail
  const identifier = getPublicPostEditIdentifier(target)
  if (!identifier) return

  void router.push(localizedPath(`/posts/edit/${identifier}`, $getLocale()))
}

onMounted(() => window.addEventListener(PUBLIC_PAGE_EDIT_REQUEST_EVENT, onPublicPageEditRequest))
onBeforeUnmount(() => window.removeEventListener(PUBLIC_PAGE_EDIT_REQUEST_EVENT, onPublicPageEditRequest))
</script>

<style>
@layer components {

.carnet-public {
  --site-color-background: #faf8ee;
  --site-color-text: #191a1c;
  --site-color-heading: #191a1c;
  --site-color-border: #deddd6;
  --site-color-accent: #596b42;
  --site-color-muted: #595a55;
  --site-color-surface: #faf8ee;
  --site-color-hover-background: #eeede5;
  --site-color-focus-ring: #596b42;
  background: #faf8ee;
  color: #191a1c;
  color-scheme: light;
}
.site-shell.carnet-public .site-post-index { min-height: 0; padding: 64px 0 80px; }
.site-shell.carnet-public .site-post-index .site-collection-intro { margin-bottom: 48px; text-align: center; }
.site-shell.carnet-public .site-collection-avatar { display: none; }
.site-shell.carnet-public .site-collection-intro h1 { font: 700 clamp(42px, 6vw, 72px)/1.05 Georgia, serif; letter-spacing: -0.035em; }
.site-shell.carnet-public .site-collection-intro p { font: 18px/1.5 Georgia, serif; }
.site-shell.carnet-public .site-public-post-language { border-radius: 0; }
.site-shell.carnet-public .site-public-post-message { font: 18px/1.5 Georgia, serif; }
.site-shell.carnet-public .site-public-post-grid {
  width: 100%;
  max-width: 100%;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 36px 28px;
  margin: 0 0 64px;
}
.site-shell.carnet-public .site-public-post {
  display: flex;
  height: auto;
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
}
.site-shell.carnet-public .site-public-post-image-link {
  align-self: stretch;
  border-radius: 14px;
}
.site-shell.carnet-public .site-public-post-image {
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  border-radius: 14px;
  object-fit: cover;
}
.site-shell.carnet-public .site-public-post-caption { height: auto; gap: 8px; }
.site-shell.carnet-public .site-public-post-title { color: #191a1c; font: 700 22px/1.2 Georgia, serif; }
.site-shell.carnet-public .site-public-post-meta { color: #596b42; }
.site-shell.carnet-public .site-public-post-image--empty {
  display: grid;
  place-items: center;
  background: #e7e5d9;
}
.site-shell.carnet-public .site-public-post-image--empty::after {
  content: 'Meriwellness';
  color: #596b42;
  font: 600 18px/1 system-ui, sans-serif;
  letter-spacing: -0.04em;
}
@media (max-width: 640px) {
  .site-shell.carnet-public .site-public-post-grid { grid-template-columns: minmax(0, 1fr); gap: 32px; }
}
.site-shell.carnet-public .site-page { color: #191a1c; }
.site-shell.carnet-public .site-author-profile h1 { font: 700 clamp(38px, 5vw, 56px)/1.08 Georgia, serif; letter-spacing: -0.035em; }
.site-shell.carnet-public .site-author-posts-heading h2 { color: #191a1c; font: 700 24px/1.2 Georgia, serif; }
.site-shell.carnet-public .site-author-posts-list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px 28px; }
.site-shell.carnet-public .site-author-post { display: flex; flex-direction: column; align-items: stretch; gap: 14px; }
.site-shell.carnet-public .site-author-post-image { width: 100%; height: auto; aspect-ratio: 4 / 3; }
.site-shell.carnet-public .site-author-post-title { font: 700 22px/1.2 Georgia, serif; }
.site-shell.carnet-public .site-author-post-meta > span { color: #40532e; }
@media (max-width: 640px) {
  .site-shell.carnet-public .site-author-posts-list { grid-template-columns: minmax(0, 1fr); }
}
.site-shell.carnet-public .site-credits-header h1,
.site-shell.carnet-public .site-post-header h1 {
  color: #191a1c;
  font: 700 clamp(38px, 5vw, 56px)/1.08 Georgia, serif;
  letter-spacing: -0.035em;
}
.site-shell.carnet-public .site-post-header { padding-block: 64px 32px; }
.site-shell.carnet-public .site-post-header .post-summary { font: 18px/1.5 Georgia, serif; }
.site-shell.carnet-public .site-preview-topic-nav .site-preview-tag { color: #40532e; border-color: #b6c0a9; }
.site-shell.carnet-public .site-preview-topic-nav .site-preview-tag-mark { background: #e8ebdf; color: #40532e; }
.site-shell.carnet-public .site-tag-display-icon { background: #e8ebdf; border-color: #b6c0a9; color: #40532e; }
.site-shell.carnet-public .site-post-content { padding-block: 32px 64px; }
.site-shell.carnet-public .site-credits-description { font: 18px/1.5 Georgia, serif; }
.site-shell.carnet-public .site-credits-section h2 { font: 700 24px/1.2 Georgia, serif; }
.site-shell.carnet-public .site-author-index .site-collection-intro,
.site-shell.carnet-public .site-tags-directory .site-collection-intro,
.site-shell.carnet-public .site-recommendations-page .site-collection-intro { margin-bottom: 56px; text-align: center; }
.site-shell.carnet-public .site-author-index-message,
.site-shell.carnet-public .site-tags-directory-empty,
.site-shell.carnet-public .carnet-recommendations-empty {
  margin: 0 auto 80px;
  padding: 36px 20px;
  border-block: 1px solid #deddd6;
  color: #191a1c;
  text-align: center;
  font: 18px/1.5 Georgia, serif;
}
.dark .site-shell.carnet-public[data-blog-theme='gastronomie'] { --site-color-accent: #596b42; }

.site-shell[data-blog-theme='gastronomie'] {
  --site-color-accent: #8a4c34;
}

.dark .site-shell[data-blog-theme='gastronomie'] {
  --site-color-accent: #f0ae8c;
}


/* Component and page styles moved from the global stylesheets. */
.site-shell > main:has(> .site-auth-page),
.site-shell > main:has(> .site-error-page) {
  display: flex;
  flex-direction: column;
}
}
</style>
