<template>
  <div class="py-6 site-post-index" :class="{ 'min-h-screen': isAdmin || !isGastronomie, 'site-post-index--public': !isAdmin && currentTab === 'published' }">
    <div class="container mx-auto px-4 md:px-8">
      <CollectionIntro
        v-if="currentTab === 'published' && !isAdmin"
        :title="publicArchiveCopy.title"
        :description="publicArchiveCopy.description"
      />

      <!-- Admin-only post controls -->
      <div v-if="isAdmin" class="site-admin-list-header">
        <div class="site-admin-list-header-copy site-admin-list-header-copy-wrap">
          <SlidingCopy
            :title="currentTab === 'published' ? $ts('pages.posts.publishedHeading') : currentTab === 'drafts' ? $ts('pages.posts.draftsHeading') : $ts('pages.posts.archivedHeading')"
            :description="currentTab === 'published' ? $ts('pages.posts.publishedDescription') : currentTab === 'drafts' ? $ts('pages.posts.draftsDescription') : $ts('pages.posts.archivedDescription')"
            :direction="copySlideDirection"
            title-class="site-admin-heading"
            description-class="site-admin-intro"
          />
        </div>
      </div>

      <ClientOnly>
        <div v-if="isAdmin" class="site-admin-post-controls">
          <AdminListTabs :model-value="activeTab" :items="adminTabs" :label="$ts('pages.posts.publishedHeading')" @select="setTab" />

          <div class="site-admin-post-actions">
            <template v-if="selection.selectionMode.value">
              <NDropdownMenu :items="exportDropdownItems" :_dropdownMenuContent="{ side: 'bottom', align: 'start' }">
                <NButton btn="ghost-gray" size="sm" :disabled="!selection.hasSelection" :loading="exporting">
                  <NIcon :name="exporting ? 'i-lucide-loader' : 'i-ph-download-simple'" :class="{ 'animate-spin': exporting }" />
                  {{ $ts('pages.posts.export') }}
                </NButton>
              </NDropdownMenu>
              <NBadge badge="soft" color="primary">{{ selection.selectedCount }}</NBadge>
              <NButton @click="() => selection.toggleSelectAllVisible(visiblePosts)" btn="ghost-gray" size="sm"
                :leading="selection.allVisibleSelected(visiblePosts) ? 'i-ph-square-duotone' : 'i-ph-list-checks'">
                {{ selection.allVisibleSelected(visiblePosts) ? $ts('pages.posts.clearAll') : $ts('pages.posts.selectAll') }}
              </NButton>
              <NTooltip :content="$ts('pages.posts.exitSelection')">
                <NButton btn="ghost-gray" icon label="i-ph-x" size="sm" @click="selection.clearSelection" />
              </NTooltip>
            </template>
            <template v-else>
              <NButton @click="isNewDrawerOpen = true" btn="primary" size="xs" leading="i-ph-plus-bold" class="site-admin-post-create">
                {{ $ts('pages.posts.newPost') }}
              </NButton>
            </template>

            <NDropdownMenu :items="postOptionsDropdownItems" :_dropdownMenuContent="{ side: 'bottom', align: 'end' }">
              <template #default>
                <NButton btn="ghost-gray" size="xs" icon :aria-label="`${currentLanguageLabel}, ${$ts('pages.posts.import')}, ${$ts('common.changeView')}`" class="site-admin-post-options-trigger">
                  <NIcon name="i-ph-dots-three-vertical" />
                </NButton>
              </template>
            </NDropdownMenu>
          </div>
        </div>
        <input ref="fileInput" type="file" accept=".zip,application/zip,application/json,application/*" class="hidden" @change="onImportFileSelected" />
        <input ref="coverFileInput" type="file" accept="image/*" class="hidden" @change="onCoverFileSelected" />
        <NewPostDrawer v-model="isNewDrawerOpen" @created="onPostCreated" />
      </ClientOnly>

      <section v-if="!isAdmin && currentTab === 'published' && (!isGastronomie || posts?.length)" class="site-public-post-filters" :aria-label="$ts('pages.posts.filtersLabel')">
        <label v-if="!isGastronomie" for="public-post-language">{{ $ts('pages.posts.languageFilter') }}</label>
        <select v-if="!isGastronomie" id="public-post-language" v-model="publicLanguageFilter" class="site-public-post-language">
          <option value="all">{{ $ts('pages.posts.allLanguages') }}</option>
          <option value="fr">{{ $ts('pages.posts.french') }}</option>
          <option value="en">{{ $ts('pages.posts.english') }}</option>
        </select>
        <div v-if="isGastronomie" class="post-language-mobile">
          <PublicLanguageDrawer v-model="publicLanguageFilter" :options="publicLanguageOptions" />
        </div>
        <div v-if="isGastronomie" class="post-language-desktop">
        <NCombobox
          v-model="publicLanguageSelection"
          :items="publicLanguageOptions"
          by="value"
          :_combobox-trigger="publicLanguageTrigger"
          :_combobox-input="{ placeholder: $getLocale() === 'fr' ? 'Chercher une langue…' : 'Search languages…', 'aria-label': $getLocale() === 'fr' ? 'Chercher une langue' : 'Search languages' }"
          :una="{ combobox: 'w-auto', comboboxList: isGastronomie ? 'post-language-options post-language-options-carnet' : 'post-language-options' }"
          :text-empty="$getLocale() === 'fr' ? 'Aucune langue' : 'No languages'"
        >
          <template #trigger>
            <span>{{ publicLanguageSelection?.label }}</span>
            <svg class="post-language-chevron" aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </template>
        </NCombobox>
        </div>
      </section>

      <div v-if="!isAdmin && currentTab === 'published' && (!isGastronomie || posts?.length) && (publicTagFilter || (!isGastronomie && publicLanguageFilter !== 'all'))" class="site-public-active-filters" role="status" aria-live="polite">
        <span v-if="!isGastronomie">{{ $ts('pages.posts.activeFilters') }}</span>
        <span v-if="!isGastronomie && publicLanguageFilter !== 'all'">{{ $ts('pages.posts.languageFilter') }}: {{ publicLanguageLabel }}</span>
        <span v-if="publicTagFilter">{{ $ts('pages.posts.topicFilter') }}: {{ publicTagFilter }}</span>
        <button v-if="!isGastronomie && publicLanguageFilter !== 'all'" type="button" @click="publicLanguageFilter = 'all'">{{ $ts('pages.posts.allLanguages') }}</button>
        <button v-if="publicTagFilter" type="button" @click="clearPublicTagFilter">{{ $ts('pages.posts.removeTopicFilter') }}</button>
        <button v-if="!isGastronomie && hasMultiplePublicFilters" type="button" @click="resetPublicFilters">{{ $ts('pages.posts.resetFilters') }}</button>
      </div>

      <div
        v-if="isAdmin && currentTab === 'published' && publicTagFilter && visiblePosts.length"
        class="site-admin-post-active-filter"
        role="status"
      >
        <span class="site-admin-post-active-filter-label">
          <NIcon name="i-ph-tag" aria-hidden="true" />
          {{ $ts('pages.posts.filteredByTag', { tag: publicTagFilter }) }}
        </span>
        <NuxtLink
          :to="localizedPath('/posts', $getLocale())"
          class="site-admin-post-active-filter-clear"
          :aria-label="$ts('pages.posts.clearTagFilter')"
          :title="$ts('pages.posts.clearTagFilter')"
        >
          <NIcon name="i-ph-x" aria-hidden="true" />
        </NuxtLink>
      </div>

      <PostsList
        v-if="isAdmin && currentTab === 'published' && posts && visiblePosts.length > 0"
        :posts="visiblePosts"
        :viewMode="viewMode"
        :isAdmin="isAdmin"
        :selectionMode="selection.selectionMode.value"
        :selectedSlugs="selection.selected.value"
        :duplicatingPosts="duplicatingPosts"
        :coverUploadingPosts="coverUploadingPosts"
        :menuItemsForPost="menuItemsForPost"
        @toggle-selected="selection.toggleSelected"
        @long-press-start="longPress.startLongPress"
        @long-press-cancel="longPress.cancelLongPress"
        @post-click="onPostCardClick"
        :linkForPost="(p) => localizedPath(`/posts/${p.slug}`, $getLocale())"
        :entered="entered"
      />

      <div v-else-if="isAdmin && currentTab === 'published' && publicTagFilter && posts && !pending" class="site-public-tag-empty">
        <p>{{ $ts('pages.posts.noPostsFound') }} — {{ publicTagFilter }}</p>
        <NuxtLink :to="localizedPath('/posts', $getLocale())">{{ $getLocale() === 'fr' ? 'Voir tous les articles' : 'View all posts' }}</NuxtLink>
      </div>

      <PublicPostArchive
        v-else-if="!isAdmin && currentTab === 'published' && posts && publicArchivePosts.length > 0"
        :posts="publicArchivePosts"
      />

      <div v-else-if="!isAdmin && currentTab === 'published' && error && !pending" class="site-public-post-message" role="alert">
        <p>{{ $ts('pages.posts.loadError') }}</p>
        <button type="button" @click="() => refreshPosts()">{{ $ts('pages.posts.retry') }}</button>
      </div>

      <div v-else-if="!isAdmin && currentTab === 'published' && posts && !posts.length && !pending" class="site-public-post-message site-public-post-empty">
        <p>{{ $ts('pages.posts.noPublishedPosts') }}</p>
        <NuxtLink v-if="isGastronomie" :to="localizedPath('/', $getLocale())">{{ $getLocale() === 'fr' ? 'Découvrir les recettes' : 'Discover recipes' }} <span aria-hidden="true">→</span></NuxtLink>
      </div>

      <div v-else-if="!isAdmin && currentTab === 'published' && posts && posts.length && !publicArchivePosts.length && !pending" class="site-public-post-message" role="status">
        <p v-if="publicLanguageFilter !== 'all' && publicTagFilter">{{ $ts('pages.posts.noPostsForLanguageAndTopic', { language: publicLanguageLabel, topic: publicTagFilter }) }}</p>
        <p v-else-if="publicLanguageFilter !== 'all'">{{ $ts('pages.posts.noPostsForLanguage', { language: publicLanguageLabel }) }}</p>
        <p v-else>{{ $ts('pages.posts.noPostsForTopic', { topic: publicTagFilter }) }}</p>
        <div class="site-public-post-message-actions">
          <button v-if="publicLanguageFilter !== 'all'" type="button" @click="publicLanguageFilter = 'all'">{{ $ts('pages.posts.allLanguages') }}</button>
          <button v-if="publicTagFilter" type="button" @click="clearPublicTagFilter">{{ $ts('pages.posts.removeTopicFilter') }}</button>
          <button v-if="hasMultiplePublicFilters" type="button" @click="resetPublicFilters">{{ $ts('pages.posts.resetFilters') }}</button>
        </div>
      </div>

      <PresentationPostGrid
        v-else-if="canShowSampleContent && currentTab === 'published' && !isAdmin && !posts && !error && !isLoadingVisible"
      />

      <!-- Loading state -->
      <div v-else-if="isLoadingVisible" class="site-public-post-loading" role="status" aria-live="polite" aria-busy="true">
        <p class="sr-only">{{ $ts('pages.posts.loading') }}</p>
        <div v-for="skeleton in 3" :key="skeleton" class="site-public-post-skeleton" aria-hidden="true"></div>
      </div>

      <div v-else-if="isPrivateListError" class="site-public-post-message" role="alert">
        <p>{{ $ts('pages.posts.loadError') }}</p>
        <button type="button" @click="retryPrivateList">{{ $ts('pages.posts.retry') }}</button>
      </div>

      <CollectionEmptyState
        v-else-if="!hasVisiblePosts && !isLoadingVisible"
        :title="emptyStateCopy.title"
        :description="emptyStateCopy.description"
        :action-label="isAdmin ? $ts('pages.posts.newPost') : undefined"
        @action="isNewDrawerOpen = true"
      />

      <!-- Drafts (admin tab) -->
      <ClientOnly>
        <PostsList
        v-if="isAdmin && currentTab === 'drafts' && !isPrivateListError && enhancedDrafts.length > 0"
          :posts="enhancedDrafts"
          :viewMode="viewMode"
          :isAdmin="isAdmin"
          :selectionMode="selection.selectionMode.value"
          :selectedSlugs="selection.selected.value"
          :duplicatingPosts="duplicatingPosts"
          :coverUploadingPosts="coverUploadingPosts"
          :menuItemsForPost="menuItemsForPost"
          @toggle-selected="selection.toggleSelected"
          @long-press-start="longPress.startLongPress"
          @long-press-cancel="longPress.cancelLongPress"
          @post-click="onPostCardClick"
          :linkForPost="(p) => localizedPath(`/posts/edit/${p.slug}`, $getLocale())"
          :entered="entered"
        />
      </ClientOnly>

      <ClientOnly>
        <PostsList
        v-if="isAdmin && currentTab === 'archived' && !isPrivateListError && enhancedArchived.length > 0"
          :posts="enhancedArchived"
          :viewMode="viewMode"
          :isAdmin="isAdmin"
          :selectionMode="selection.selectionMode.value"
          :selectedSlugs="selection.selected.value"
          :duplicatingPosts="duplicatingPosts"
          :coverUploadingPosts="coverUploadingPosts"
          :menuItemsForPost="menuItemsForPost"
          @toggle-selected="selection.toggleSelected"
          @long-press-start="longPress.startLongPress"
          @long-press-cancel="longPress.cancelLongPress"
          @post-click="onPostCardClick"
          :linkForPost="(p) => localizedPath(`/posts/${p.slug}`, $getLocale())"
          :entered="entered"
        />
      </ClientOnly>
    </div>
  </div>

  <div v-if="!isAdmin && currentTab === 'published'" class="site-public-archive-footer">
    <NewsletterSubscription />
    <HomeRecommendations />
  </div>

  <EditPostDialog v-model="editDialogOpen" :post="postToEdit" @saved="onPostSaved" />

  <!-- Confirm Delete Modal -->
  <NDialog v-model:open="confirmDialogOpen">
    <NDialogContent class="max-w-md">
      <NDialogHeader>
        <NDialogTitle>{{ $ts('common.deletePost') }}</NDialogTitle>
      </NDialogHeader>

      <NDialogDescription>
        <p class="text-sm text-gray-700 dark:text-gray-300">{{ $ts('pages.posts.deletePostConfirm', { name: postPendingDelete?.name ?? '' }) }}</p>
      </NDialogDescription>

      <NDialogFooter class="flex items-center gap-2 justify-end mt-4">
        <NButton btn="ghost-gray" size="sm" @click="confirmDialogOpen = false">{{ $ts('common.cancel') }}</NButton>
        <NButton btn="solid-red" size="sm" @click="confirmDelete" :loading="deleting">{{ $ts('common.delete') }}</NButton>
      </NDialogFooter>
    </NDialogContent>
  </NDialog>
</template>

<script setup lang="ts">
import profile from '#site-profile'
import type { Post } from '~~/shared/types/post'
import { onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useStorage } from '@vueuse/core'
import PublicPostArchive from '~/components/PublicPostArchive.vue'
import EditPostDialog from '~/components/EditPostDialog.vue' 
import PresentationPostGrid from '~/components/PresentationPostGrid.vue'
import { localizedPath } from '~/utils/presentationPosts'
import { getAdminPostsListToLoad, resolvePostsTab } from '~/utils/postCollection'
import { resolveTagName } from '~~/shared/utils/tag-localization'
import { fetchAllPages } from '~/utils/fetchAllPages'
import { resolveBlogTheme } from '~~/shared/blog-theme'

const canShowSampleContent = profile.features.sampleContent
const { settings: siteSettings } = await useSiteSettings()
const isGastronomie = computed(() => profile.features.recipes && resolveBlogTheme(profile.id, siteSettings.value?.blogTheme) === 'gastronomie')
const router = useRouter()
const route = useRoute()
const publicTagFilter = computed(() => {
  const tag = route.query.tag
  return typeof tag === 'string' && tag.trim() ? resolveTagName(tag) : ''
})
const confirmDialogOpen = ref(false)
const postPendingDelete = ref<Post | null>(null)
const deleting = ref(false)
const duplicatingPosts = ref(new Set<string | number>())
const exporting = ref(false)

const selection = useSelection()
const longPress = useLongPress((slug: string) => {
  selection.setSelectionMode(true)
})

const { enhancePost } = usePost()
const { user, loggedIn } = useUserSession()
const isAdmin = computed(() => loggedIn.value && user.value?.role === 'admin')

// New post drawer state + handler
const isNewDrawerOpen = ref(false)
function onPostCreated(p: Post) {
  // Insert into the currently visible list so the UI updates immediately
  if (activeTab.value === 'published') {
    if (!posts.value) posts.value = [p]
    else posts.value.unshift(p)
  } else if (activeTab.value === 'drafts') {
    if (!drafts.value) drafts.value = [p]
    else drafts.value.unshift(p)
  }
}

// Quick edit dialog state
const editDialogOpen = ref(false)
const postToEdit = ref<Post | null>(null)

function onPostSaved(updated: Post) {
  postToEdit.value = null
  editDialogOpen.value = false
  refreshAllLists()
}

const { $ts, $getLocale } = useI18n()
const config = useRuntimeConfig()
const publicArchiveCopy = computed(() => {
  const locale = $getLocale() === 'fr' ? 'fr' : 'en'
  return { title: $ts('pages.posts.publishedHeading'), description: profile.archiveDescription[locale] }
})

const showAllLanguages = useStorage('posts.showAllLanguages', false)
const selectedLanguage = useStorage<'en' | 'fr'>(
  'posts.languageFilter.v2',
  $getLocale() === 'fr' ? 'fr' : 'en',
)

const languageFilter = computed(() => {
  if (!isAdmin.value || showAllLanguages.value || (publicTagFilter.value && loggedIn.value && user.value?.role === 'admin')) return undefined
  return selectedLanguage.value
})

const publicLanguageFilter = useState<'all' | 'en' | 'fr'>('public-post-language-filter', () => 'all')
const publicLanguageTrigger = computed(() => ({
  'aria-label': $ts('pages.posts.languageFilter'),
  una: { comboboxTrigger: 'post-language-trigger', btnTrailing: 'hidden' },
}))
const publicLanguageOptions = computed(() => [
  { value: 'all' as const, label: $ts('pages.posts.allLanguages') },
  { value: 'fr' as const, label: $ts('pages.posts.french') },
  { value: 'en' as const, label: $ts('pages.posts.english') },
])
const publicLanguageSelection = computed({
  get: () => publicLanguageOptions.value.find(option => option.value === publicLanguageFilter.value),
  set: (option) => { if (option) publicLanguageFilter.value = option.value },
})
const publicLanguageLabel = computed(() => publicLanguageFilter.value === 'fr' ? $ts('pages.posts.french') : $ts('pages.posts.english'))
const hasMultiplePublicFilters = computed(() => publicLanguageFilter.value !== 'all' && Boolean(publicTagFilter.value))

async function clearPublicTagFilter() {
  await router.push({ path: route.path, query: { ...route.query, tag: undefined } })
}

async function resetPublicFilters() {
  publicLanguageFilter.value = 'all'
  await clearPublicTagFilter()
}

const currentLanguageLabel = computed(() => {
  if (showAllLanguages.value) {
    return $getLocale() === 'fr' ? 'Toutes les langues' : 'All languages'
  }

  return selectedLanguage.value === 'fr' ? 'Français' : 'English'
})

function setLanguageFilter(language: 'en' | 'fr' | 'all') {
  showAllLanguages.value = language === 'all'
  if (language !== 'all') selectedLanguage.value = language
}

const postsQuery = computed(() => ({
  language: languageFilter.value,
  tag: isAdmin.value ? publicTagFilter.value || undefined : undefined,
  limit: 50,
  page: 1,
}))
const { data: posts, pending, error, refresh: refreshPosts } = await useFetch<Post[]>('/api/posts', {
  query: postsQuery,
  lazy: true,
  transform: firstPage => fetchAllPages(
    firstPage,
    page => $fetch<Post[]>('/api/posts', { query: { ...postsQuery.value, page } }),
  ),
})
// Drafts & archived (lazy fetch on toggle)
const { data: drafts, pending: draftsPending, error: draftsError, execute: fetchDrafts } = useFetch<Post[]>('/api/posts/drafts', {
  immediate: false,
  transform: firstPage => fetchAllPages(firstPage, page => $fetch<Post[]>('/api/posts/drafts', { query: { page } }), 25),
})
const { data: archived, pending: archivedPending, error: archivedError, execute: fetchArchived } = useFetch<Post[]>('/api/posts/archived', {
  immediate: false,
  transform: firstPage => fetchAllPages(firstPage, page => $fetch<Post[]>('/api/posts/archived', { query: { page } }), 25),
})

// previously used toggles: replaced by admin tab (`activeTab`) and setTab()
// Admin tab state – controls which list is shown for admins (published/drafts/archived)
const activeTab = useStorage<'published'|'drafts'|'archived'>('posts.activeTab', 'published')
const {
  fileInput,
  coverFileInput,
  coverUploadingPosts,
  triggerImportFile,
  triggerCoverUpload,
  onCoverFileSelected,
  removeCover,
  onImportFileSelected,
} = usePostCollectionAssets({
  refreshLists: refreshAllLists,
  navigate: path => router.push(localizedPath(path, $getLocale())),
})
const copySlideDirection = ref(1)
const tabOrder = ['published', 'drafts', 'archived'] as const
const adminTabs = computed(() => [
  { value: 'published' as const, label: $ts('pages.posts.published') },
  { value: 'drafts' as const, label: $ts('pages.posts.drafts') },
  { value: 'archived' as const, label: $ts('pages.posts.archived') },
])
// Persistent view preference: 'cards' or 'list'
const viewMode = useStorage<'cards'|'list'>('posts.viewMode.v2', 'list')

const viewDropdownItems = computed(() => [
  { label: $ts('pages.posts.cardsView'), onSelect: () => (viewMode.value = 'cards'), leading: 'i-ph-squares-four', trailing: viewMode.value === 'cards' ? 'i-ph-check' : undefined },
  { label: $ts('pages.posts.listView'), onSelect: () => (viewMode.value = 'list'), leading: 'i-ph-list-checks', trailing: viewMode.value === 'list' ? 'i-ph-check' : undefined },
])

const languageDropdownItems = computed(() => [
  {
    label: 'English',
    onSelect: () => setLanguageFilter('en'),
    leading: 'i-ph-translate',
    trailing: !showAllLanguages.value && selectedLanguage.value === 'en' ? 'i-ph-check' : undefined,
  },
  {
    label: 'Français',
    onSelect: () => setLanguageFilter('fr'),
    leading: 'i-ph-translate',
    trailing: !showAllLanguages.value && selectedLanguage.value === 'fr' ? 'i-ph-check' : undefined,
  },
  { class: 'site-admin-post-options-separator', _dropdownMenuSeparator: { class: 'site-admin-post-options-separator' } },
  {
    label: $getLocale() === 'fr' ? 'Toutes les langues' : 'All languages',
    onSelect: () => setLanguageFilter('all'),
    leading: 'i-ph-globe-hemisphere-west',
    trailing: showAllLanguages.value ? 'i-ph-check' : undefined,
  },
])

const postOptionsDropdownItems = computed(() => [
  {
    label: $ts('common.language'),
    leading: 'i-ph-globe',
    items: languageDropdownItems.value,
  },
  { class: 'site-admin-post-options-separator', _dropdownMenuSeparator: { class: 'site-admin-post-options-separator' } },
  { label: $ts('pages.posts.import'), onSelect: triggerImportFile, leading: 'i-ph-file-arrow-up' },
  { class: 'site-admin-post-options-separator', _dropdownMenuSeparator: { class: 'site-admin-post-options-separator' } },
  {
    label: $ts('common.changeView'),
    leading: viewMode.value === 'cards' ? 'i-ph-squares-four' : 'i-ph-list-checks',
    items: viewDropdownItems.value,
  },
])

function setTab(tab: 'published'|'drafts'|'archived') {
  if (!isAdmin.value) return
  if (tab === activeTab.value) return
  copySlideDirection.value = tabOrder.indexOf(tab) > tabOrder.indexOf(activeTab.value) ? 1 : -1
  activeTab.value = tab
}

const currentTab = computed(() => resolvePostsTab(activeTab.value, isAdmin.value))
const emptyStateCopy = computed(() => {
  if (isAdmin.value && activeTab.value === 'drafts') {
    return {
      title: $ts('pages.posts.emptyDraftsHeading'),
      description: $ts('pages.posts.emptyDraftsDescription'),
    }
  }

  if (isAdmin.value && activeTab.value === 'archived') {
    return {
      title: $ts('pages.posts.emptyArchivedHeading'),
      description: $ts('pages.posts.emptyArchivedDescription'),
    }
  }

  return {
    title: $ts('pages.posts.emptyHeading'),
    description: $ts('pages.posts.emptyDescription'),
  }
})

const enhancedPosts = computed(() => posts.value ? posts.value.map(p => enhancePost(p)) : [])
const publicArchivePosts = computed(() => {
  let filteredPosts = enhancedPosts.value
  if (publicLanguageFilter.value !== 'all') {
    filteredPosts = filteredPosts.filter(post => post.language?.toLowerCase().startsWith(publicLanguageFilter.value))
  }
  if (!publicTagFilter.value) return filteredPosts
  const tag = publicTagFilter.value.toLocaleLowerCase()
  return filteredPosts.filter(post => post.tags?.some(item => item.name.toLocaleLowerCase() === tag))
})
watch([publicTagFilter, isAdmin], ([tag, admin]) => {
  if (tag && admin && activeTab.value !== 'published') setTab('published')
}, { immediate: true })
const enhancedDrafts = computed(() => drafts.value ? drafts.value.map(p => enhancePost(p)) : [])
const enhancedArchived = computed(() => archived.value ? archived.value.map(p => enhancePost(p)) : [])

const visiblePosts = computed(() => {
  if (currentTab.value === 'published') return isAdmin.value ? enhancedPosts.value : publicArchivePosts.value
  if (currentTab.value === 'drafts') return enhancedDrafts.value
  if (currentTab.value === 'archived') return enhancedArchived.value
  return [] as Post[]
})

// Resolve private list loading only after the current session is known.
function handleGlobalKeydown(e: KeyboardEvent) {
  if (!isAdmin.value) return
  // Ignore if event already handled or modifier keys are pressed
  if (e.defaultPrevented) return
  if (e.metaKey || e.ctrlKey || e.altKey) return

  // Don't react while the user is typing in inputs, textareas, or contentEditable elements
  const target = e.target as HTMLElement | null
  if (target) {
    const tag = target.tagName?.toLowerCase()
    if (tag === 'input' || tag === 'textarea' || target.isContentEditable) return
  }

  const key = (e.key || '').toLowerCase()
  if (key === 'a') setTab('archived')
  else if (key === 'p') setTab('published')
  else if (key === 'd') setTab('drafts')
  else if (key === 'l') viewMode.value = viewMode.value === 'list' ? 'cards' : 'list'
}

onMounted(() => {
  // Only attach global listener in the browser
  if (import.meta.client) {
    window.addEventListener('keydown', handleGlobalKeydown)
  }
})

watch([isAdmin, activeTab], ([admin, tab]) => {
  const listToLoad = getAdminPostsListToLoad(admin, tab)
  if (listToLoad === 'drafts' && !drafts.value) fetchDrafts()
  if (listToLoad === 'archived' && !archived.value) fetchArchived()
}, { immediate: true })

onUnmounted(() => {
  longPress.cancelLongPress()
  if (import.meta.client) {
    window.removeEventListener('keydown', handleGlobalKeydown)
  }
})

// subtle entrance animation state for post cards
const entered = ref(false)

// Whether currently visible content contains any posts (used for empty-state logic)
const hasVisiblePosts = computed(() => {
  if (currentTab.value === 'published') return visiblePosts.value.length > 0
  if (currentTab.value === 'drafts') return enhancedDrafts.value.length > 0
  if (currentTab.value === 'archived') return enhancedArchived.value.length > 0
  return false
})

const isLoadingVisible = computed(() => {
  if (currentTab.value === 'published') return pending.value
  if (currentTab.value === 'drafts') return draftsPending.value
  if (currentTab.value === 'archived') return archivedPending.value
  return false
})

const isPrivateListError = computed(() => {
  if (!isAdmin.value) return false
  if (currentTab.value === 'drafts') return Boolean(draftsError.value)
  if (currentTab.value === 'archived') return Boolean(archivedError.value)
  return false
})

function retryPrivateList() {
  if (currentTab.value === 'drafts') return fetchDrafts()
  if (currentTab.value === 'archived') return fetchArchived()
}

// trigger entrance animations only after loading state and visible posts are ready
watch(
  [() => visiblePosts.value.length, () => isLoadingVisible.value, () => currentTab.value],
  async ([len, loading]) => {
    // only animate when content is ready
    if (loading) return
    entered.value = false
    await nextTick()
    // small rAF+timeout ensures DOM & initial styles are flushed before toggling
    if (import.meta.client) {
      const raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : (cb: FrameRequestCallback) => setTimeout(cb, 16)
      raf(() => setTimeout(() => { entered.value = true }, 30))
    } else {
      // Server / non-browser: mark entered immediately to avoid calling browser APIs (prevents SSR errors)
      entered.value = true
    }
  },
  { immediate: true }
)

const metaTitle = profile.useDefaultSeo ? $ts('pages.posts.metaTitle') : `${publicArchiveCopy.value.title} — ${profile.siteName}`
const metaDescription = profile.useDefaultSeo ? $ts('pages.posts.metaDescription') : publicArchiveCopy.value.description

useSeoMeta({
  title: metaTitle,
  description: metaDescription,
  ogTitle: metaTitle,
  ogDescription: metaDescription,
  ogUrl: `${config.public.siteUrl}/posts`,
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${config.public.siteUrl}/posts` }],
})

function exportFileName(extension: string, ids: string[]) {
  if (ids.length === 1) return `${ids[0]}-export.${extension}`
  return `posts-export-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`
}

async function exportPosts(format: 'zip' | 'json', includeAssets: boolean, idsOverride?: string[]) {
  const ids = idsOverride ?? Array.from(selection.selected.value)
  if (!ids.length) return
  exporting.value = true
  try {
    if (format === 'zip') {
      const res = await fetch('/api/posts/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers: ids, format: 'zip', includeAssets }),
        credentials: 'include',
      })
      if (!res.ok) throw new Error(await res.text())
      const blobRes = await res.blob()
      const url = URL.createObjectURL(blobRes)
      const a = document.createElement('a')
      a.href = url
      a.download = exportFileName('zip', ids)
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } else {
      const data = await $fetch('/api/posts/export', {
        method: 'POST' as any,
        body: { identifiers: ids, format: 'json', includeAssets: false },
      })
      const jsonBlob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(jsonBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = exportFileName('json', ids)
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    }
  } catch (err) {
    console.error('Failed to export posts', err)
    alert('Export failed: ' + String(err))
  } finally {
    exporting.value = false
  }
}

const exportDropdownItems = computed(() => [
  { label: $ts('pages.posts.exportZip', { count: selection.selectedCount.value || 0 }), onSelect: () => exportPosts('zip', true), leading: exporting.value ? 'i-lucide-loader animate-spin' : 'i-ph-download-simple', disabled: !selection.hasSelection.value },
  { label: $ts('pages.posts.clearSelection'), onSelect: () => selection.clearSelection(), leading: 'i-ph-x', disabled: !selection.hasSelection.value },
  { label: $ts('common.done'), onSelect: () => selection.setSelectionMode(false), leading: 'i-ph-check', disabled: false },
])

// Router + post management actions (admin only)
async function refreshAllLists() {
  try {
    await refreshPosts()
    if (isAdmin.value && (drafts.value || activeTab.value === 'drafts')) await fetchDrafts()
    if (isAdmin.value && (archived.value || activeTab.value === 'archived')) await fetchArchived()
  } catch (e) {
    console.error('Failed to refresh post lists', e)
  }
}

async function updatePostStatus(post: Post, status: 'draft'|'published'|'archived') {
  try {
    await $fetch(`/api/posts/${post.slug}`, { method: 'PUT' as any, body: { status } })
    await refreshAllLists()
  } catch (e) {
    console.error('Failed to update status', e)
    throw e
  }
}

async function deletePost(post: Post) {
  // If this is called directly (not via dialog) prompt via dialog
  if (!post) return
  try {
    await $fetch(`/api/posts/${post.slug}`, { method: 'DELETE' as any })
    await refreshAllLists()
  } catch (e) {
    console.error('Failed to delete post', e)
    throw e
  }
}

function editPost(post: Post) {
  router.push(localizedPath(`/posts/edit/${post.slug}`, $getLocale()))
}

function menuItemsForPost(post: Post) {
  const isDup = duplicatingPosts.value.has(post.slug)
  const isCoverBusy = coverUploadingPosts.value.has(post.slug)
  return [
    {
      label: $ts('pages.posts.status'),
      items: [
        { label: $ts('pages.posts.draft'), trailing: post.status === 'draft' ? 'i-ph-check' : undefined, onSelect: () => !isDup && updatePostStatus(post, 'draft'), disabled: isDup },
        { label: $ts('pages.posts.published'), trailing: post.status === 'published' ? 'i-ph-check' : undefined, onSelect: () => !isDup && updatePostStatus(post, 'published'), disabled: isDup },
        { label: $ts('pages.posts.archived'), trailing: post.status === 'archived' ? 'i-ph-check' : undefined, onSelect: () => !isDup && updatePostStatus(post, 'archived'), disabled: isDup },
      ]
    },
    {
      label: $ts('pages.posts.cover'),
      items: [
        { label: post.image?.src ? $ts('pages.posts.replaceCover') : $ts('pages.posts.addCover'), leading: 'i-ph-image', onSelect: () => !isDup && !isCoverBusy && triggerCoverUpload(post), disabled: isDup || isCoverBusy },
        { label: $ts('pages.posts.removeCover'), leading: 'i-ph-trash', onSelect: () => !isDup && !isCoverBusy && removeCover(post), disabled: isDup || isCoverBusy || !post.image?.src, color: 'danger' },
      ],
    },
    { label: $ts('common.preview'), onSelect: () => previewPost(post), leading: 'i-ph-external-link', disabled: isDup },
    { label: $ts('pages.posts.select'), onSelect: () => (selection.setSelectionMode(true), selection.toggleSelected(post.slug)), leading: 'i-ph-check', disabled: isDup },
    { label: $ts('pages.posts.exportZip', { count: 1 }), onSelect: () => exportPosts('zip', true, [post.slug]), leading: 'i-ph-download-simple', disabled: isDup },
    { label: $ts('pages.posts.openEditor'), onSelect: () => !isDup && editPost(post), leading: 'i-ph-pencil-line-fill', disabled: isDup },
    { label: $ts('common.edit'), onSelect: () => !isDup && (postToEdit.value = post, editDialogOpen.value = true), leading: 'i-ph-pencil', disabled: isDup },
    { label: $ts('pages.posts.duplicate'), onSelect: () => !isDup && duplicatePost(post), leading: 'i-ph-copy', disabled: isDup },
    { label: $ts('common.deletePost'), onSelect: () => !isDup && (postPendingDelete.value = post, confirmDialogOpen.value = true), leading: 'i-ph-trash', color: 'danger', disabled: isDup },
  ]
}

function previewPost(post: Post) {
  window.open(localizedPath(`/posts/${post.slug}`, $getLocale()), '_blank')
}

async function confirmDelete() {
  if (!postPendingDelete.value) return
  deleting.value = true
  try {
    await deletePost(postPendingDelete.value)
    postPendingDelete.value = null
    confirmDialogOpen.value = false
  } catch (e) {
    console.error(e)
  } finally {
    deleting.value = false
  }
}

async function duplicatePost(post: Post) {
  if (!post) return
  // Add to set (reassign to trigger reactivity)
  duplicatingPosts.value = new Set([...duplicatingPosts.value, post.slug])
  try {
    const created: any = await $fetch(`/api/posts/${post.slug}/duplicate`, { method: 'POST' as any })
    if (created?.slug) {
      router.push(localizedPath(`/posts/edit/${created.slug}`, $getLocale()))
    }
  } catch (e) {
    console.error('Failed to duplicate post', e)
  } finally {
    // Remove from set (reassign to trigger reactivity)
    const s = new Set(duplicatingPosts.value)
    s.delete(post.slug)
    duplicatingPosts.value = s
  }
}

function onPostCardClick(evt: MouseEvent, post: Post) {
  if (selection.selectionMode.value) {
    evt.preventDefault()
    selection.toggleSelected(post.slug)
  }
}
</script>

<style>
@layer components {

/* Component and page styles moved from the global stylesheets. */
.site-shell .site-post-index { padding-top: 70px; }
.site-shell .site-post-index.site-post-index > .container { box-sizing: border-box; width: min(700px, calc(100% - 32px)); max-width: 700px; padding-inline: 0; }
.site-shell .site-post-index .site-collection-intro { width: 100%; margin: 0 0 80px; }
.site-shell .site-post-index .site-collection-avatar { margin-bottom: 40px; }
.site-shell .site-post-index .site-admin-list-header-copy-wrap { width: 100%; }
.site-shell .site-post-index .site-admin-list-header-copy-wrap .site-text-slide-layer { display: grid; align-content: start; gap: 8px; }
.site-shell .site-post-index--public { min-height: 0; padding-bottom: 0; }
.site-shell .site-post-index--public .site-public-post-archive { margin-bottom: 0; }
.site-shell .site-public-tag-empty { margin: 0 auto 64px; color: var(--site-color-text); text-align: center; }
.site-shell .site-public-tag-empty > a { display: inline-block; margin: 12px 0 28px; color: var(--site-color-accent); }
.site-shell .site-public-tag-empty .site-public-post-archive { text-align: left; }
.site-shell .site-public-post-filters { display: flex; align-items: center; gap: 12px; max-width: 1200px; margin: 28px auto 20px; color: var(--site-color-text); }
.site-shell .site-public-post-language { min-height: 40px; padding: 0 36px 0 12px; border: 1px solid var(--site-color-border); border-radius: 10px; background: var(--site-color-background); color: var(--site-color-text); }
.site-shell .post-language-mobile { display: none; }
@media (max-width: 767px) {
  .site-shell .post-language-mobile { display: block; width: 100%; }
  .site-shell .post-language-desktop { display: none; }
}
.site-shell .post-language-trigger { display: inline-flex; align-items: center; justify-content: space-between; gap: 24px; min-height: 44px; min-width: 220px; padding: 8px 14px; border: 1px solid var(--site-color-border); background: var(--site-color-background); color: var(--site-color-text); }
.site-shell .post-language-chevron { display: block; flex: none; width: 16px; height: 16px; }
.site-shell .post-language-trigger:focus-visible { outline: 2px solid #596b42; outline-offset: 3px; }
.post-language-options-carnet { background: #faf8ee; color: #191a1c; border: 1px solid #deddd6; }
.post-language-options-carnet .input-wrapper { padding: 4px 4px 6px; border-bottom: 1px solid #deddd6; }
.post-language-options-carnet .input-wrapper:focus-within { border-bottom: 2px solid #596b42; }
.post-language-options-carnet input { border: 0; background: #faf8ee; color: #191a1c; }
.post-language-options-carnet input:focus { outline: none !important; }
.post-language-options-carnet input::placeholder { color: #595a55; }
.post-language-options-carnet [role='presentation'] { padding-top: 6px; padding-bottom: 6px; }
.post-language-options-carnet [role='option'] { min-height: 38px; color: #191a1c; }
.post-language-options-carnet [role='option'][data-highlighted], .post-language-options-carnet [role='option'][aria-selected='true'] { background: #e8ebdf; color: #191a1c; }
.site-shell.carnet-public .site-public-post-empty { display: grid; justify-items: center; gap: 18px; margin: 0 auto 80px; padding: 36px 20px; border-top: 1px solid #deddd6; border-bottom: 1px solid #deddd6; }
.site-shell.carnet-public .site-public-post-empty p { margin: 0; }
.site-shell.carnet-public .site-public-post-empty a { color: #596b42; font: 600 15px/1.4 system-ui, sans-serif; text-decoration: underline; text-underline-offset: 4px; }
.site-shell .site-public-active-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; max-width: 1200px; margin: 0 auto 20px; color: color-mix(in srgb, var(--site-color-text) 72%, transparent); font-size: 0.9rem; }
.site-shell .site-public-active-filters button,
.site-shell .site-public-post-message button { border: 0; padding: 4px 0; background: transparent; color: var(--site-color-accent); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.site-shell .site-public-post-message { margin: 48px auto 72px; color: var(--site-color-text); text-align: center; }
.site-shell .site-public-post-message-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 20px; margin-top: 16px; }
.site-shell .site-public-post-loading { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; max-width: 1200px; margin: 24px auto 64px; }
.site-shell .site-public-post-skeleton { min-height: 220px; border-radius: 16px; background: color-mix(in srgb, var(--site-color-text) 8%, transparent); animation: site-post-skeleton-pulse 1.4s ease-in-out infinite alternate; }
@keyframes site-post-skeleton-pulse { to { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .site-shell .site-public-post-skeleton { animation: none; } }
@media (max-width: 640px) {
  .site-shell .site-public-post-filters { align-items: stretch; flex-direction: column; margin-top: 20px; }
  .site-shell .site-public-post-language { width: 100%; }
  .site-shell .site-public-post-loading { grid-template-columns: 1fr; }
  .site-shell .site-public-post-skeleton { min-height: 180px; }
}
.site-shell .site-post-index { background: var(--site-color-background); color: var(--site-color-text); }
.site-shell .site-post-index > .container { width: min(700px, calc(100% - 32px)); max-width: 700px; margin-inline: auto; }
.site-shell .site-post-index > .container { padding-inline: 0; }
.site-shell .site-post-index [class~="border-gray-200"] { border-color: var(--site-color-border); }
@media (max-width: 1023px) {
  .site-shell .site-post-index { padding-top: 40px; }
}
@media (max-width: 1023px) {
  .site-shell .site-post-index .site-collection-avatar { margin-bottom: 32px; }
}
@media (max-width: 1023px) {
  .site-shell .site-post-index .site-collection-intro { margin-bottom: 52px; }
}
}
</style>
