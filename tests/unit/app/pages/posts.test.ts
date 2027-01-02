import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearNuxtState } from '#app'
import { nextTick, ref } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  useUserSession: vi.fn(),
  useFetch: vi.fn(),
  useSelection: vi.fn(),
  useLongPress: vi.fn(),
  usePost: vi.fn(),
  usePostCollectionAssets: vi.fn(),
  useI18n: vi.fn(),
  useSiteSettings: vi.fn(),
}))

mockNuxtImport('useUserSession', () => mocks.useUserSession)
mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('useSelection', () => mocks.useSelection)
mockNuxtImport('useLongPress', () => mocks.useLongPress)
mockNuxtImport('usePost', () => mocks.usePost)
mockNuxtImport('usePostCollectionAssets', () => mocks.usePostCollectionAssets)
mockNuxtImport('useI18n', () => mocks.useI18n)
mockNuxtImport('useSiteSettings', () => mocks.useSiteSettings)

import PostsPage from '../../../../app/pages/posts/index.vue'

describe('posts page access and public states', () => {
  let loggedIn: ReturnType<typeof ref<boolean>>
  let user: ReturnType<typeof ref<{ role: string } | null>>
  let publicPosts: ReturnType<typeof ref<unknown[] | undefined>>
  let publicPending: ReturnType<typeof ref<boolean>>
  let publicError: ReturnType<typeof ref<Error | null>>
  let draftPosts: ReturnType<typeof ref<unknown[] | undefined>>
  let archivedPosts: ReturnType<typeof ref<unknown[] | undefined>>
  let draftError: ReturnType<typeof ref<Error | null>>
  let archivedError: ReturnType<typeof ref<Error | null>>
  let fetchDrafts: ReturnType<typeof vi.fn>
  let fetchArchived: ReturnType<typeof vi.fn>
  let refreshPosts: ReturnType<typeof vi.fn>
  const wrappers: Array<{ unmount: () => void }> = []

  beforeEach(() => {
    localStorage.clear()
    loggedIn = ref(false)
    user = ref(null)
    publicPosts = ref([])
    publicPending = ref(false)
    publicError = ref(null)
    refreshPosts = vi.fn()
    draftPosts = ref(undefined)
    archivedPosts = ref(undefined)
    draftError = ref(null)
    archivedError = ref(null)
    fetchDrafts = vi.fn(async () => { draftPosts.value = [] })
    fetchArchived = vi.fn(async () => { archivedPosts.value = [] })

    mocks.useUserSession.mockReturnValue({ loggedIn, user })
    mocks.useSiteSettings.mockResolvedValue({ settings: ref(null) })
    mocks.useFetch.mockImplementation((url: string) => {
      if (url === '/api/posts') return { data: publicPosts, pending: publicPending, error: publicError, refresh: refreshPosts }
      if (url === '/api/posts/drafts') return { data: draftPosts, pending: ref(false), error: draftError, execute: fetchDrafts }
      if (url === '/api/posts/archived') return { data: archivedPosts, pending: ref(false), error: archivedError, execute: fetchArchived }
      throw new Error(`Unexpected fetch ${url}`)
    })
    mocks.useSelection.mockReturnValue({
      selectionMode: ref(false),
      selected: ref(new Set()),
      selectedCount: ref(0),
      hasSelection: ref(false),
      allVisibleSelected: vi.fn(() => false),
      clearSelection: vi.fn(),
      toggleSelectAllVisible: vi.fn(),
      toggleSelected: vi.fn(),
      setSelectionMode: vi.fn(),
    })
    mocks.useLongPress.mockReturnValue({ startLongPress: vi.fn(), cancelLongPress: vi.fn() })
    mocks.usePost.mockReturnValue({ enhancePost: (post: unknown) => post })
    mocks.usePostCollectionAssets.mockReturnValue({
      fileInput: ref(null),
      coverFileInput: ref(null),
      coverUploadingPosts: ref(new Set()),
      triggerImportFile: vi.fn(),
      triggerCoverUpload: vi.fn(),
      onCoverFileSelected: vi.fn(),
      removeCover: vi.fn(),
      onImportFileSelected: vi.fn(),
    })
    mocks.useI18n.mockReturnValue({
      $ts: (key: string) => key,
      $getLocale: () => 'en',
    })
  })

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount())
    clearNuxtState('public-post-language-filter')
  })

  async function mountPostsPage() {
    const wrapper = await mountSuspended(PostsPage, { route: '/posts', shallow: true })
    wrappers.push(wrapper)
    return wrapper
  }

  it('keeps a persisted private tab out of an anonymous empty public list and ignores D/A/P', async () => {
    localStorage.setItem('posts.activeTab', 'drafts')
    const wrapper = await mountPostsPage()
    await flushPromises()

    expect(wrapper.findComponent({ name: 'CollectionIntro' }).exists()).toBe(true)
    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.noPublishedPosts')
    expect(wrapper.findComponent({ name: 'PresentationPostGrid' }).exists()).toBe(false)
    expect(fetchDrafts).not.toHaveBeenCalled()
    expect(fetchArchived).not.toHaveBeenCalled()

    for (const key of ['d', 'a', 'p']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }))
    }
    await nextTick()

    expect(localStorage.getItem('posts.activeTab')).toBe('drafts')
    expect(fetchDrafts).not.toHaveBeenCalled()
    expect(fetchArchived).not.toHaveBeenCalled()
  })

  it('shows a loading state before the explicit empty state for a public [] response', async () => {
    publicPending.value = true
    const wrapper = await mountPostsPage()
    await flushPromises()

    expect(wrapper.text()).toContain('pages.posts.loading')
    expect(wrapper.findComponent({ name: 'CollectionEmptyState' }).exists()).toBe(false)
    expect(wrapper.findAll('.site-public-post-skeleton')).toHaveLength(3)

    publicPending.value = false
    await nextTick()

    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.noPublishedPosts')
    expect(wrapper.findComponent({ name: 'PresentationPostGrid' }).exists()).toBe(false)
  })

  it('starts with all public languages and gives a language-specific empty state', async () => {
    publicPosts.value = [{ language: 'en', tags: [] }]
    const wrapper = await mountPostsPage()
    const languageSelect = wrapper.find('#public-post-language')

    expect(languageSelect.element.value).toBe('all')
    await languageSelect.setValue('fr')

    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.noPostsForLanguage')
    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.allLanguages')
    expect(languageSelect.element.value).toBe('fr')
  })

  it('keeps the selected public language when returning to the posts page', async () => {
    publicPosts.value = [{ language: 'en', tags: [] }]
    const first = await mountPostsPage()
    await first.find('#public-post-language').setValue('fr')
    first.unmount()
    wrappers.splice(wrappers.indexOf(first), 1)
    const returned = await mountPostsPage()
    expect(returned.find('#public-post-language').element.value).toBe('fr')
    expect(returned.find('.site-public-post-message').text()).toContain('pages.posts.noPostsForLanguage')
  })

  it('shows an error and retry for a failed draft list instead of an empty state', async () => {
    loggedIn.value = true
    user.value = { role: 'admin' }
    localStorage.setItem('posts.activeTab', 'drafts')
    draftError.value = new Error('Second page failed')
    const wrapper = await mountPostsPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('pages.posts.loadError')
    expect(wrapper.findComponent({ name: 'CollectionEmptyState' }).exists()).toBe(false)
    const attempts = fetchDrafts.mock.calls.length
    await wrapper.get('[role="alert"] button').trigger('click')
    expect(fetchDrafts).toHaveBeenCalledTimes(attempts + 1)
  })

  it('shows a distinct retry action when loading public posts fails', async () => {
    publicError.value = new Error('network unavailable')
    const wrapper = await mountPostsPage()

    expect(wrapper.find('[role="alert"]').text()).toContain('pages.posts.loadError')
    await wrapper.find('[role="alert"] button').trigger('click')
    expect(refreshPosts).toHaveBeenCalledTimes(1)
  })

  it('offers to clear a topic filter while keeping the language selector independent', async () => {
    publicPosts.value = [{ language: 'en', tags: [] }]
    const wrapper = await mountSuspended(PostsPage, { route: '/posts?tag=missing-topic', shallow: true })
    wrappers.push(wrapper)

    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.noPostsForTopic')
    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.removeTopicFilter')
    expect(wrapper.find('#public-post-language').element.value).toBe('all')
  })

  it('shows the combined empty state and resets the language selection', async () => {
    publicPosts.value = [{ language: 'en', tags: [{ name: 'other-topic' }] }]
    const wrapper = await mountSuspended(PostsPage, { route: '/posts?tag=missing-topic', shallow: true })
    wrappers.push(wrapper)
    await wrapper.find('#public-post-language').setValue('fr')
    await flushPromises()

    expect(wrapper.find('.site-public-post-message').text()).toContain('pages.posts.noPostsForLanguageAndTopic')
    const resetButton = wrapper.findAll('.site-public-post-message button').find(button => button.text() === 'pages.posts.resetFilters')
    expect(resetButton).toBeDefined()
    await resetButton!.trigger('click')
    await flushPromises()

    expect(wrapper.find('#public-post-language').element.value).toBe('all')
  })

  it('does not apply the public language filter to the admin tag list after login', async () => {
    publicPosts.value = [{ language: 'en', tags: [{ name: 'project' }] }]
    const wrapper = await mountSuspended(PostsPage, { route: '/posts?tag=project', shallow: true })
    wrappers.push(wrapper)
    await wrapper.find('#public-post-language').setValue('fr')

    loggedIn.value = true
    user.value = { role: 'admin' }
    await flushPromises()

    const postsList = wrapper.findComponent({ name: 'PostsList' })
    expect(postsList.exists()).toBe(true)
    expect(postsList.props('posts')).toHaveLength(1)
    expect(wrapper.find('.site-public-active-filters').exists()).toBe(false)
  })

  it('loads the persisted private list when the session becomes admin and returns to public on logout', async () => {
    localStorage.setItem('posts.activeTab', 'archived')
    const wrapper = await mountPostsPage()
    await flushPromises()
    expect(fetchArchived).not.toHaveBeenCalled()

    loggedIn.value = true
    user.value = { role: 'admin' }
    await flushPromises()
    expect(fetchArchived).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.site-admin-list-header').exists()).toBe(true)

    loggedIn.value = false
    user.value = null
    await nextTick()
    expect(wrapper.findComponent({ name: 'CollectionIntro' }).exists()).toBe(true)
    expect(fetchDrafts).not.toHaveBeenCalled()
  })

  it('keeps the admin shortcuts and private-list loading available to an administrator', async () => {
    loggedIn.value = true
    user.value = { role: 'admin' }
    localStorage.setItem('posts.activeTab', 'published')
    const wrapper = await mountPostsPage()
    await flushPromises()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))
    await flushPromises()
    expect(localStorage.getItem('posts.activeTab')).toBe('drafts')
    expect(fetchDrafts).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await flushPromises()
    expect(localStorage.getItem('posts.activeTab')).toBe('archived')
    expect(fetchArchived).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
    await flushPromises()
    expect(localStorage.getItem('posts.activeTab')).toBe('published')
    expect(wrapper.find('.site-admin-list-header').exists()).toBe(true)
  })
})
