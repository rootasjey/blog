<template>
  <!-- Mobile Menu Drawer -->
  <aside
    v-if="isMobileMenuOpen"
    class="fixed inset-0 z-50 bg-black/50 lg:hidden"
    @click="closeMobileMenu"
  >
    <div
      class="fixed left-0 top-0 bottom-0 w-80 bg-white dark:bg-gray-900 overflow-y-auto"
      @click.stop
    >
      <div class="p-6">
        <button @click="closeMobileMenu" class="mb-8">
          <div class="i-ph-x w-6 h-6"></div>
        </button>

        <nav class="space-y-1">
          <NuxtLink
            :to="localizedPath('/', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.home') }}
          </NuxtLink>
          <NuxtLink
            :to="localizedPath('/about', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.about') }}
          </NuxtLink>
          <NuxtLink
            :to="localizedPath('/authors', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.authors') }}
          </NuxtLink>
          <NuxtLink
            :to="localizedPath('/tags', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.tags') }}
          </NuxtLink>
          <NuxtLink
            v-if="showRecommendations"
            :to="localizedPath('/recommendations', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.recommendations') }}
          </NuxtLink>
          <NuxtLink
            v-if="profile.features.donations"
            :to="localizedPath('/donate', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.donate') }}
          </NuxtLink>
          <template v-if="!isLoggedIn">
            <NuxtLink
              :to="localizedPath('/signin', $getLocale())"
              class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
              @click="closeMobileMenu"
            >
              {{ $ts('common.signin') }}
            </NuxtLink>
          </template>
          <template v-else>
            <button @click="() => { handleLogout(); closeMobileMenu(); }" class="w-full text-left block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors">{{ $ts('common.signout') }}</button>
          </template>
          <NuxtLink
            :to="localizedPath('/signup', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('common.signup') }}
          </NuxtLink>
          <NuxtLink
            v-if="profile.features.newsletter"
            :to="localizedPath('/subscribe', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('common.subscribe') }}
          </NuxtLink>
          <NuxtLink
            v-if="profile.features.membership"
            :to="localizedPath('/membership', $getLocale())"
            class="block py-3 px-4 text-base hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition-colors"
            @click="closeMobileMenu"
          >
            {{ $ts('nav.membership') }}
          </NuxtLink>
        </nav>

        <!-- Keep account controls together when signed in. -->
        <div v-if="!isLoggedIn" class="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-3 px-4">{{ $ts('common.language') }}</p>
          <div class="flex flex-wrap gap-2 px-4">
            <NuxtLink
              v-for="locale in $getLocales()"
              :key="locale.code"
              :to="$switchLocalePath(locale.code)"
              class="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
              :class="locale.code === $getLocale()
                ? 'bg-black dark:bg-white text-white dark:text-black'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'"
            >
              {{ locale.displayName || locale.code }}
            </NuxtLink>
          </div>
        </div>

        <!-- Social Icons in Mobile Drawer -->
        <div class="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <div class="flex items-center gap-4 px-4">
            <a
              v-for="s in orderedSocials"
              :key="s.platform + s.url"
              :href="s.url"
              target="_blank"
              rel="noopener"
              class="site-interactive-hover text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
            >
              <div :class="`${iconClass(s.platform)} w-5 h-5`"></div>
            </a>
          </div>
        </div>
      </div>
    </div>
  </aside>

  <header class="site-masthead">
    <div class="mx-auto">
      <!-- Mobile Top Bar -->
      <div class="lg:hidden flex items-center justify-between px-4 py-3"
        :class="{
          'bg-white/80 dark:bg-gray-950/80 backdrop-blur': isScrolled
        }"
      >
        <NuxtLink :to="localizedPath('/', $getLocale())" class="site-mobile-brand ml-1 flex items-center gap-2 bg-black/10 px-3 py-1 rounded-full">
          <span
            class="site-wordmark font-title font-bold text-xl"
            :class="{
              'text-white': !isScrolled && router.currentRoute.value.path === '/',
            }"
          >
          {{ siteBrandName }}
        </span>
        </NuxtLink>
        <div class="site-header-controls flex items-center gap-3">
          <NDropdownMenu v-if="isContentEditMode" :items="pageEditMenuItems" :_dropdownMenuContent="{ class: 'site-header-edit-menu' }">
            <NButton btn="ghost-gray" size="xs" class="site-header-edit-mode-trigger">{{ editModeLabel }}</NButton>
          </NDropdownMenu>
          <NDropdownMenu
            v-if="isLoggedIn"
            :items="dropdownItems"
            :_dropdownMenuContent="{ class: 'site-header-user-menu' }"
            :_dropdownMenuSubContent="{ class: 'site-header-user-menu-sub' }"
          >
            <NButton
              btn="~"
              rounded="full"
              class="site-header-avatar-trigger min-w-0 p-1"
              :aria-label="$ts('common.profile')"
            >
              <NuxtImg
                v-if="currentAvatarProvider === 'hubblob' && !generatedAvatarFailed"
                provider="hubblob"
                :src="currentAvatarUrl"
                :alt="currentUser.value?.name || $ts('common.profile')"
                class="site-header-avatar-image w-6 h-6 rounded-full"
                @error="generatedAvatarFailed = true"
              />
              <img
                v-else-if="currentAvatarUrl && !generatedAvatarFailed"
                :src="currentAvatarUrl"
                :alt="currentUser.value?.name || $ts('common.profile')"
                class="site-header-avatar-image w-6 h-6 rounded-full"
                @error="generatedAvatarFailed = true"
              />
              <NAvatar v-else :label="userInitial" avatar="solid-black" size="xs" class="important:font-600 font-title" />
            </NButton>
          </NDropdownMenu>
          <NButton
            v-else
            icon
            btn="ghost-gray"
            class="hover:scale-105 active:scale-99 transition-transform"
            :class="{
              'color-white': scrollY === 0 && router.currentRoute.value.path === '/',
            }"
            @click="toggleTheme"
            :aria-label="$ts('nav.toggleTheme')"
          >
            <!-- SSR friendly: render both icons and toggle with CSS `dark:` utilities to avoid hydration mismatch. -->
            <div class="i-ph-moon-bold block dark:hidden w-6 h-6"></div>
            <div class="i-ph-sun-bold hidden dark:block w-6 h-6"></div>
            <span class="sr-only">{{ $ts('nav.toggleTheme') }}</span>
          </NButton>
        </div>
      </div>

      <!-- Desktop Header -->
      <div class="site-header-desktop">
        <!-- Row 1: Centered Logo -->
        <div
          class="site-header-brand"
        >
          <NuxtLink :to="localizedPath('/', $getLocale())" class="flex items-center">
            <span
              class="site-wordmark"
            >
              {{ siteBrandName }}
            </span>
          </NuxtLink>
        </div>

        <!-- Row 2: Social | Navigation | Auth -->
        <div class="site-header-grid grid items-center px-6 max-w-7xl mx-auto grid-cols-3">
          <!-- Left: Social Icons -->
          <div class="site-header-social">
            <a
              v-for="s in orderedSocials"
              :key="s.platform + s.url"
              :href="s.url"
              target="_blank"
              rel="noopener"
              class="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
            >
              <div :class="`${iconClass(s.platform)} w-4.5 h-4.5`"></div>
            </a>
          </div>

          <!-- Center: Navigation Links -->
          <nav class="site-header-nav">
            <NuxtLink :to="localizedPath('/', $getLocale())" class="site-interactive-hover font-600">
              {{ $ts('nav.home') }}
            </NuxtLink>
            <NuxtLink :to="localizedPath('/posts', $getLocale())" class="site-interactive-hover font-600">
              {{ $ts('nav.posts') }}
            </NuxtLink>
            <NuxtLink v-if="profile.features.portfolio" :to="localizedPath('/projects', $getLocale())" class="site-interactive-hover font-600">
              {{ $ts('nav.projects') }}
            </NuxtLink>
            <div
              class="site-header-pages"
              :data-open="isPagesMenuOpen"
              @mouseenter="isPagesMenuOpen = true"
              @mouseleave="isPagesMenuOpen = false"
              @focusin="isPagesMenuOpen = true"
              @focusout="closePagesMenuOnFocusLeave"
              @keydown.esc="isPagesMenuOpen = false"
            >
              <button
                type="button"
                class="site-interactive-hover"
                :aria-expanded="isPagesMenuOpen"
                aria-haspopup="true"
                @click="isPagesMenuOpen = true"
              >
                {{ pagesLabel }}
              </button>
              <nav class="site-header-pages-menu" :aria-label="pagesLabel" @click="isPagesMenuOpen = false">
                <NuxtLink :to="localizedPath('/about', $getLocale())">{{ $ts('nav.about') }}</NuxtLink>
                <NuxtLink :to="localizedPath('/tags', $getLocale())">{{ $ts('nav.tags') }}</NuxtLink>
                <NuxtLink v-if="showRecommendations" :to="localizedPath('/recommendations', $getLocale())">{{ $ts('nav.recommendations') }}</NuxtLink>
                <NuxtLink v-if="profile.features.donations" :to="localizedPath('/donate', $getLocale())">{{ $ts('nav.donate') }}</NuxtLink>
                <NuxtLink :to="localizedPath('/authors', $getLocale())">{{ $ts('nav.authors') }}</NuxtLink>
                <NuxtLink :to="localizedPath('/credits', $getLocale())">{{ $ts('footer.credits') }}</NuxtLink>
              </nav>
            </div>
          </nav>

          <!-- Right: Auth + Search + Theme -->
          <div class="site-header-controls flex items-center gap-3 justify-self-end">
            <NDropdownMenu v-if="isContentEditMode" :items="pageEditMenuItems" :_dropdownMenuContent="{ class: 'site-header-edit-menu' }">
              <NButton btn="ghost-gray" size="xs" class="site-header-edit-mode-trigger">{{ editModeLabel }}</NButton>
            </NDropdownMenu>
            <template v-if="!isLoggedIn">
              <NuxtLink :to="localizedPath('/signin', $getLocale())" class="site-interactive-hover text-sm font-600 text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors">
                {{ $ts('common.signin') }}
              </NuxtLink>
            </template>

            <template v-else>
              <NDropdownMenu
                :items="dropdownItems"
                :_dropdownMenuContent="{ class: 'site-header-user-menu' }"
                :_dropdownMenuSubContent="{ class: 'site-header-user-menu-sub' }"
              >
                <NButton btn="~" rounded="full" class="site-header-avatar-trigger min-w-0 p-0">
                  <NuxtImg
                    v-if="currentAvatarProvider === 'hubblob' && !generatedAvatarFailed"
                    provider="hubblob"
                    :src="currentAvatarUrl"
                    :alt="currentUser.value?.name || $ts('common.profile')"
                    class="site-header-avatar-image w-6 h-6 rounded-full"
                    @error="generatedAvatarFailed = true"
                  />
                  <img
                    v-else-if="currentAvatarUrl && !generatedAvatarFailed"
                    :src="currentAvatarUrl"
                    :alt="currentUser.value?.name || $ts('common.profile')"
                    class="site-header-avatar-image w-6 h-6 rounded-full"
                    @error="generatedAvatarFailed = true"
                  />
                  <NAvatar v-else :label="userInitial" avatar="solid-black" size="xs" class="important:font-600 font-title" />
                </NButton>
              </NDropdownMenu>
            </template>
            <NCombobox
              v-if="!isLoggedIn"
              :items="themeOptions"
              by="value"
              :model-value="currentThemeObj"
              @update:model-value="onThemeChange"
              size="xs"
              :una="{ combobox: 'w-auto min-w-0', comboboxList: 'w-44 min-w-44 site-header-combobox-menu' }"
              :_combobox-trigger="{ trailing: '', una: { comboboxTrigger: 'site-interactive-hover site-header-control-trigger site-header-theme-trigger w-7 h-7 min-w-7 min-h-7 p-0 border-none shadow-none hover:shadow-none focus:shadow-none', comboboxTriggerTrailing: 'hidden', btnTrailing: 'hidden' } }"
              :_combobox-input="{ class: 'border-none' }"
            >
              <template #trigger="{ modelValue }">
                <div :class="modelValue?.icon || 'i-ph-sun'" class="site-theme-icon" />
              </template>
              <template #label="{ item }">
                <div class="flex items-center gap-2 text-xs">
                  <div :class="item.icon" class="w-4 h-4" />
                  {{ item.label }}
                </div>
              </template>
            </NCombobox>
            <button v-if="!isLoggedIn" type="button" @click="openSearch" class="site-interactive-hover site-header-search text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors" :aria-label="$ts('nav.openSearch')">
              <div class="i-ph-magnifying-glass w-3.5 h-3.5"></div>
            </button>
            <NCombobox
              v-if="!isLoggedIn"
              :items="localeOptions"
              by="code"
              :model-value="currentLocaleObj"
              @update:model-value="onLocaleChange"
              size="xs"
              :una="{ combobox: 'w-auto min-w-0', comboboxList: 'w-auto cursor-pointer site-header-combobox-menu' }"
              :_combobox-trigger="{ trailing: '', una: { comboboxTrigger: 'site-interactive-hover site-header-control-trigger site-header-locale-trigger w-auto min-w-0 border-none shadow-none hover:shadow-none focus:shadow-none', comboboxTriggerTrailing: 'hidden', btnTrailing: 'hidden' } }"
              :_combobox-input="{ class: 'border-none' }"
            >
              <template #trigger="{ modelValue }">
                <span class="text-sm font-semibold tracking-wide">{{ modelValue?.code?.toLowerCase() || 'en' }}</span>
              </template>
              <template #label="{ item }">
                <span class="text-xs">{{ item.displayName }}</span>
              </template>
            </NCombobox>
          </div>
        </div>
      </div>
    </div>
  </header>

  <ClientOnly>
    <AdminSiteSettingsDrawer v-model:open="siteSettingsDrawerOpen" />
  </ClientOnly>
  <SiteBrandEditor
    :open="siteBrandEditorOpen"
    :brand-name="siteBrandName"
    :saving="siteBrandSaving"
    :error="siteBrandError"
    @update:open="siteBrandEditorOpen = $event"
    @save="saveSiteBrandName"
  />
</template>

<script setup lang="ts">
import { computed, isRef, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useHeaderScroll } from '../composables/useHeaderScroll'
import useGlobalSearch from '~/composables/useGlobalSearch'
import useSiteSettings from '~/composables/useSiteSettings'
import { localizedPath } from '~/utils/presentationPosts'
import { troncheAvatarUrl } from '~/utils/troncheAvatar'
import { requestPublicPageEdit } from '~/utils/publicPageEditRequests'
import profile from '#site-profile'

type ThemePreference = 'light' | 'dark' | 'system'
type ThemeMenuScope = 'desktop' | 'mobile'

const { user, loggedIn, fetch: refreshSession, clear: clearSession } = useUserSession()
const router = useRouter()
const { settings: publicSiteSettings, socials: siteSocials, updateSiteBrandName } = await useSiteSettings()
const showRecommendations = computed(() => Boolean(publicSiteSettings.value.recommendationsContent?.items.length) || user.value?.role === 'admin')
const siteBrandName = computed(() => publicSiteSettings.value.siteBrandName || profile.brandName)

const orderedSocials = computed(() => [...siteSocials.value].filter((s) => s.enabled !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)))

const isLoggedIn = computed(() => (typeof loggedIn === 'boolean' ? loggedIn : loggedIn.value))
const currentUser = computed(() => (isRef(user) ? (user.value as any) : user as any))
const userInitial = computed(() => (currentUser.value?.name ? currentUser.value.name.charAt(0).toUpperCase() : ''))
const generatedAvatarFailed = ref(false)
const currentAvatarUrl = computed(() => currentUser.value?.avatar || troncheAvatarUrl(currentUser.value?.name || '', 64))
const currentAvatarProvider = computed(() => currentAvatarUrl.value.startsWith('/users/') ? 'hubblob' : undefined)
watch(currentAvatarUrl, () => { generatedAvatarFailed.value = false })
const isAdmin = computed(() => isLoggedIn.value && currentUser.value?.role === 'admin')
const siteEditMode = usePublicPageEditMode()
const isContentEditMode = computed(() => isAdmin.value && siteEditMode.value)
watch(isAdmin, (admin) => {
  if (!admin) siteEditMode.value = false
}, { immediate: true })

const isMobileMenuOpen = ref(false)
const isPagesMenuOpen = ref(false)
const colorMode = useColorMode()
const { isScrolled, y: scrollY } = useHeaderScroll({ threshold: 12 })
const siteSettingsDrawerOpen = ref(false)
const siteBrandEditorOpen = ref(false)
const siteBrandSaving = ref(false)
const siteBrandError = ref('')

const desktopThemeMenu = createThemeMenuController()
const mobileThemeMenu = createThemeMenuController()
const desktopThemeOpen = computed({
  get: () => desktopThemeMenu.open.value,
  set: (val: boolean) => onThemeMenuOpenChange('desktop', val),
})
const mobileThemeOpen = computed({
  get: () => mobileThemeMenu.open.value,
  set: (val: boolean) => onThemeMenuOpenChange('mobile', val),
})

// Global search modal
const { open: openSearchModal } = useGlobalSearch()
function openSearch() { openSearchModal() }

function goSearch() {
  router.push(localizedPath('/search', $getLocale()))
}

async function handleLogout() {
  try {
    await $fetch('/api/logout', { method: 'POST' })
    await clearSession()
    await refreshSession()
    router.push(localizedPath('/', $getLocale()))
  } catch (err) {
    console.error('Logout failed', err)
  }
}

const { $ts, $getLocale, $switchLocale, $switchLocalePath, $getLocales } = useI18n()
const editModeLabel = computed(() => $getLocale() === 'fr' ? 'Mode édition' : 'Edit mode')
const editModeMenuLabel = computed(() => $getLocale() === 'fr' ? 'Mode édition (E)' : 'Edit mode (E)')
const pageEditMenuItems = computed(() => {
  const locale = $getLocale()
  const currentPath = router.currentRoute.value.path.replace(/\/+$/, '') || '/'
  const homePath = localizedPath('/', locale).replace(/\/+$/, '') || '/'
  const aboutPath = localizedPath('/about', locale).replace(/\/+$/, '') || '/'
  const recommendationsPath = localizedPath('/recommendations', locale).replace(/\/+$/, '') || '/'
  const siteBrandItem = {
    label: locale === 'fr' ? 'Nom du site' : 'Site title',
    leading: 'i-ph-text-aa',
    onSelect: () => {
      siteBrandError.value = ''
      siteBrandEditorOpen.value = true
    },
  }

  if (currentPath === homePath) {
    return [
      siteBrandItem,
      { label: 'Introduction', leading: 'i-ph-text-aa', onSelect: () => requestPublicPageEdit('home-intro') },
      { label: $ts('nav.recommendations'), leading: 'i-ph-cards', onSelect: () => requestPublicPageEdit('recommendations') },
    ]
  }

  if (currentPath === aboutPath) {
    return [siteBrandItem, { label: locale === 'fr' ? 'Page À propos' : 'About page', leading: 'i-ph-info', onSelect: () => requestPublicPageEdit('about') }]
  }

  if (currentPath === recommendationsPath) {
    return [siteBrandItem, { label: $ts('nav.recommendations'), leading: 'i-ph-cards', onSelect: () => requestPublicPageEdit('recommendations') }]
  }

  return [siteBrandItem, { label: locale === 'fr' ? 'Aucune section éditable ici' : 'No editable sections here', disabled: true }]
})

async function saveSiteBrandName(name: string) {
  siteBrandSaving.value = true
  siteBrandError.value = ''
  try {
    await updateSiteBrandName(name)
    siteBrandEditorOpen.value = false
  } catch {
    siteBrandError.value = $getLocale() === 'fr' ? 'Impossible d’enregistrer le nom du site.' : 'Could not save the site title.'
  } finally {
    siteBrandSaving.value = false
  }
}

function toggleContentEditMode() {
  if (!isAdmin.value) return
  siteEditMode.value = !siteEditMode.value
}

function isEditingField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')
}

function hasActiveOverlay() {
  const overlays = document.querySelectorAll(
    '[role="dialog"], [role="menu"], [role="listbox"], .site-header-pages-menu, aside.fixed.inset-0',
  )

  return [...overlays].some((overlay) => {
    const style = window.getComputedStyle(overlay)
    return style.display !== 'none' && style.visibility !== 'hidden' && overlay.getClientRects().length > 0
  })
}

function onEditModeKeydown(event: KeyboardEvent) {
  if (!isAdmin.value) return
  if (typeof event.key !== 'string') return

  if (event.key === 'Escape') {
    if (!isContentEditMode.value || hasActiveOverlay()) return

    event.preventDefault()
    siteEditMode.value = false
    return
  }

  if (event.key.toLowerCase() !== 'e' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (isEditingField(event.target) || hasActiveOverlay()) return
  if (event.target instanceof HTMLElement && event.target.closest('[role="menu"], [role="listbox"]')) return

  event.preventDefault()
  siteEditMode.value = !isContentEditMode.value
}

onMounted(() => window.addEventListener('keydown', onEditModeKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onEditModeKeydown))

const pagesLabel = computed(() => {
  const translated = $ts('nav.pages')
  return (translated.toLocaleLowerCase() === 'nav.pages' ? 'pages' : translated).toLocaleLowerCase()
})

const localeOptions = computed(() => $getLocales().map(l => ({ code: l.code, displayName: l.displayName || l.code })))

const currentLocaleObj = computed(() => {
  const code = $getLocale()
  return localeOptions.value.find(l => l.code === code) || localeOptions.value[0]
})

function onLocaleChange(item: { code: string } | null) {
  if (item?.code) $switchLocale(item.code)
}

const themeOptions = computed(() => [
  { value: 'light', label: $ts('nav.light'), icon: 'i-ph-sun' },
  { value: 'dark', label: $ts('nav.dark'), icon: 'i-ph-moon' },
  { value: 'system', label: $ts('nav.system'), icon: 'i-ph-laptop' },
])

const currentThemeObj = computed(() => {
  const pref = colorMode.preference as ThemePreference
  return themeOptions.value.find(o => o.value === pref) || themeOptions.value[0]
})

const dropdownItems = computed(() => [
  { label: $ts('common.search'), leading: 'i-ph-magnifying-glass', onSelect: openSearch },
  { class: 'site-header-user-menu-separator', _dropdownMenuSeparator: { class: 'site-header-user-menu-separator' } },
  {
    label: $ts('common.language'),
    leading: 'i-ph-globe',
    _dropdownMenuSubContent: { class: 'site-header-user-menu-sub' },
    items: localeOptions.value.map(locale => ({
      label: locale.displayName,
      trailing: locale.code === $getLocale() ? 'i-ph-check' : undefined,
      onSelect: () => onLocaleChange(locale),
    })),
  },
  {
    label: $ts('nav.theme'),
    leading: 'i-ph-sun',
    _dropdownMenuSubContent: { class: 'site-header-user-menu-sub' },
    items: themeOptions.value.map(theme => ({
      label: theme.label,
      leading: theme.icon,
      trailing: theme.value === currentThemeObj.value?.value ? 'i-ph-check' : undefined,
      onSelect: () => onThemeChange(theme),
    })),
  },
  { class: 'site-header-user-menu-separator', _dropdownMenuSeparator: { class: 'site-header-user-menu-separator' } },
  ...(isAdmin.value
    ? [
        { label: $ts('nav.admin'), leading: 'i-ph-squares-four', onSelect: () => { router.push(localizedPath('/admin', $getLocale())) } },
        { label: $ts('nav.siteSocials'), leading: 'i-ph-share-network', onSelect: () => { siteSettingsDrawerOpen.value = true } },
      ]
    : []),
  ...(isAdmin.value
    ? [{
        label: editModeMenuLabel.value,
        leading: 'i-ph-pencil-simple',
        trailing: isContentEditMode.value ? 'i-ph-check' : undefined,
        onSelect: toggleContentEditMode,
      }]
    : []),
  { label: $ts('common.settings'), leading: 'i-ph-gear-six', onSelect: () => { router.push(localizedPath('/settings', $getLocale())) } },
  { label: $ts('common.profile'), leading: 'i-ph-user-circle', onSelect: () => { router.push(localizedPath('/profile', $getLocale())) } },
  { class: 'site-header-user-menu-separator', _dropdownMenuSeparator: { class: 'site-header-user-menu-separator' } },
  { label: $ts('common.signout'), leading: 'i-ph-sign-out', onSelect: async () => { await handleLogout() } },
])

function onThemeChange(item: { value: string } | null) {
  if (item?.value) setThemePreference(item.value as ThemePreference)
}

const dropdownContentProps = computed(() => ({
  align: 'end' as const,
  onEscapeKeyDown: () => closeThemeMenus(),
  onInteractOutside: () => closeThemeMenus(),
  onPointerDownOutside: () => closeThemeMenus(),
  onFocusOutside: () => closeThemeMenus(),
}))

function setThemePreference(preference: ThemePreference) {
  colorMode.preference = preference
  closeThemeMenus()
}

function closeThemeMenus() {
  desktopThemeMenu.close()
  mobileThemeMenu.close()
}

function openThemeMenu(scope: ThemeMenuScope) {
  closeThemeMenus()
  const menu = scope === 'desktop' ? desktopThemeMenu : mobileThemeMenu
  menu.requestOpen()
}

function onThemeMenuOpenChange(scope: ThemeMenuScope, nextOpen: boolean) {
  const menu = scope === 'desktop' ? desktopThemeMenu : mobileThemeMenu
  menu.handleOpenChange(nextOpen)
  if (!nextOpen) {
    const otherMenu = scope === 'desktop' ? mobileThemeMenu : desktopThemeMenu
    otherMenu.close()
  }
}

function onThemePressStart(scope: ThemeMenuScope, event: PointerEvent) {
  if (event.pointerType !== 'touch') return
  closeThemeMenus()
  const menu = scope === 'desktop' ? desktopThemeMenu : mobileThemeMenu
  menu.scheduleLongPress()
}

function onThemePressEnd(scope: ThemeMenuScope) {
  const menu = scope === 'desktop' ? desktopThemeMenu : mobileThemeMenu
  menu.cancelLongPress()
}

function closeMobileMenu() {
  isMobileMenuOpen.value = false
}

function closePagesMenuOnFocusLeave(event: FocusEvent) {
  const menu = event.currentTarget as HTMLElement
  if (!menu.contains(event.relatedTarget as Node | null)) {
    isPagesMenuOpen.value = false
  }
}

function toggleTheme() {
  let newColorMode: ThemePreference = 'light'
  switch  (colorMode.preference) {
    case 'light':
      newColorMode = 'dark'
      break
    case 'dark':
      newColorMode = 'system'
      break
    case 'system':
      newColorMode = 'light'
      break
  }
  colorMode.value = newColorMode
  console.log('Toggling theme to', colorMode.value)
  setThemePreference(newColorMode)
}

function createThemeMenuController() {
  const open = ref(false)
  const allowOpen = ref(false)
  const longPressTimer = ref<number | null>(null)

  function clearTimer() {
    if (longPressTimer.value) {
      clearTimeout(longPressTimer.value)
      longPressTimer.value = null
    }
  }

  function requestOpen() {
    allowOpen.value = true
    open.value = true
  }

  function scheduleLongPress() {
    if (!import.meta.client) return
    clearTimer()
    longPressTimer.value = window.setTimeout(() => {
      allowOpen.value = true
      open.value = true
    }, 450)
  }

  function cancelLongPress() {
    clearTimer()
    if (!open.value) allowOpen.value = false
  }

  function close() {
    clearTimer()
    open.value = false
    allowOpen.value = false
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      close()
      return
    }

    if (!allowOpen.value) {
      open.value = false
      return
    }

    open.value = true
  }

  onBeforeUnmount(clearTimer)

  return { open, requestOpen, scheduleLongPress, cancelLongPress, close, handleOpenChange }
}

function iconClass(platform?: string) {
  if (!platform) return 'i-ph-link'
  const p = platform.toLowerCase()
  if (p.includes('twitter') || p === 'x') return 'i-ph-x-logo'
  if (p.includes('facebook')) return 'i-ph-facebook-logo'
  if (p.includes('instagram')) return 'i-ph-instagram-logo'
  if (p.includes('pinterest')) return 'i-ph-pinterest-logo'
  if (p.includes('youtube')) return 'i-ph-youtube-logo'
  if (p.includes('tiktok')) return 'i-ph-tiktok-logo'
  if (p.includes('github')) return 'i-ph-github-logo'
  if (p.includes('linkedin')) return 'i-ph-linkedin-logo'
  return 'i-ph-link'
}
</script>
