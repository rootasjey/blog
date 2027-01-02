<template>
  <Transition name="page" appear>
    <div>
      <TagsDirectory
        v-if="!tagsPending && !tagsError"
        :tags="directoryTags"
        :is-admin="isAdmin"
        :is-edit-mode="isContentEditMode"
        @translations="reviewOpen = true"
        @create="openNewTag"
        @edit="openEditTag"
        @delete="onDeleteFromDirectory"
      />
      <section v-else class="site-page site-tags-state">
        <div>
          <h1>{{ $ts('pages.tags.heading') }}</h1>
          <p>{{ $ts('pages.tags.description') }}</p>
          <p v-if="tagsPending" class="site-tags-state-loading">{{ $ts('pages.tags.loading') }}</p>
          <EmptyState v-else :title="$ts('pages.tags.unavailable')" :description="$ts('pages.tags.unavailableDesc')" />
        </div>
      </section>

      <div v-if="!isAdmin && !tagsPending && !tagsError" class="site-public-archive-footer site-public-tags-footer">
        <NewsletterSubscription />
        <HomeRecommendations />
      </div>

  <TagTranslationReview v-if="isAdmin" v-model:open="reviewOpen" :tags="tags" @saved="replaceTag" />
  <NDialog v-model:open="tagDialogOpen" modal>
    <NDialogContent class="max-w-lg max-h-[90dvh] overflow-y-auto" :dismissible="!generating" :show-close="!generating">
      <NDialogHeader>
        <NDialogTitle>{{ editingTag ? $ts('pages.tags.editTag') : $ts('pages.tags.createTag') }}</NDialogTitle>
      </NDialogHeader>

      <NDialogDescription>
        <div class="space-y-3">
          <TagLanguageFields
            v-if="tagDialogOpen"
            v-model="fields"
            v-model:busy="generating"
            :identifier="canonicalName"
          />
          <NInput v-model="tagCategory" :placeholder="$ts('pages.tags.categoryPlaceholder')" input="outline" class="site-tag-dialog-field" />
          <div class="pt-1">
            <p class="mb-2 text-sm font-medium">{{ $ts('pages.tags.iconLabel') }}</p>
            <TagIconPicker
              :enabled="tagDialogOpen"
              :icon="tagIcon"
              :icon-svg="tagIconSvg"
              :tag-name="fields.title_en || canonicalName"
              :label="$ts('pages.tags.iconLabel')"
              :letter-label="$ts('pages.tags.keepInitial')"
              :search-label="$ts('pages.tags.iconSearchPlaceholder')"
              :loading-label="$ts('pages.tags.iconLoading')"
              :empty-label="$ts('pages.tags.iconNoResults')"
              :error-label="$ts('pages.tags.iconLoadError')"
              :retry-label="$ts('pages.tags.iconRetry')"
              @update:icon="tagIcon = $event"
              @update:icon-svg="tagIconSvg = $event"
            />
          </div>
          <TagColorPicker
            v-model="tagColor"
          />
        </div>
      </NDialogDescription>

      <NDialogFooter class="flex items-center gap-2 justify-end mt-4">
        <NButton btn="ghost-gray" size="sm" :disabled="generating" @click="tagDialogOpen = false">{{ $ts('common.cancel') }}</NButton>
        <NButton btn="solid-black" size="sm" @click="saveTag" :disabled="generating || !canonicalName || !fields.title_en?.trim()" :loading="saving" class="px-6">{{ $ts('common.save') }}</NButton>
      </NDialogFooter>
    </NDialogContent>
  </NDialog>

  <NDialog v-model:open="confirmDialogOpen">
    <NDialogContent class="max-w-md">
      <NDialogHeader>
        <NDialogTitle>{{ $ts('pages.tags.deleteTagTitle') }}</NDialogTitle>
      </NDialogHeader>

      <NDialogDescription>
        <p class="text-sm text-gray-700 dark:text-gray-300">{{ $ts('pages.tags.deleteTagConfirm', { name: tagPendingDelete?.name ?? '' }) }}</p>
      </NDialogDescription>

      <NDialogFooter class="flex items-center gap-2 justify-end mt-4">
        <NButton btn="ghost-gray" size="sm" @click="confirmDialogOpen = false">{{ $ts('common.cancel') }}</NButton>
        <NButton btn="solid-red" size="sm" @click="confirmDelete" :loading="deleting" class="px-5 py-0 min-h-0">{{ $ts('common.delete') }}</NButton>
      </NDialogFooter>
    </NDialogContent>
  </NDialog>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import profile from '#site-profile'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import type { ApiTag } from '~~/shared/types/tags'
import { tagSlug, tagTranslationFields, type TagTranslations } from '~~/shared/utils/tag-localization'
import type { Post as ApiPost } from '~~/shared/types/post'
import { EXCLUDED_TAGS } from '~/utils/tagConstants'
import { getPublicTagEditId, PUBLIC_PAGE_EDIT_REQUEST_EVENT, type PublicPageEditTarget } from '~/utils/publicPageEditRequests'

const { enhancePost } = usePost()
const tagStore = useTagStore()
const config = useRuntimeConfig()

// Tags (use useFetch for SSR-safe hydration)
const { data: tagsData, pending: tagsPending, error: tagsError } = await useFetch<ApiTag[]>('/api/tags')
const tags = ref<ApiTag[]>(tagsData.value ?? [])
// keep tags ref in sync with fetched data (works on both server and client)
watch(tagsData, (v) => { tags.value = v ?? [] })
const { $ts, $getLocale } = useI18n()
const showPublicCarnet = inject<ComputedRef<boolean>>('showPublicCarnet', computed(() => false))
const publicHeading = computed(() => {
  if (!showPublicCarnet.value) return $ts('pages.tags.heading')
  return $getLocale() === 'fr' ? 'Thèmes' : 'Topics'
})
const publicDescription = computed(() => {
  if (!showPublicCarnet.value) return $ts('pages.tags.description')
  return $getLocale() === 'fr' ? 'Explorez les articles par thème.' : 'Explore posts by topic.'
})
useSeoMeta({
  title: () => `${publicHeading.value} - ${profile.useDefaultSeo ? $ts('seo.siteName') : profile.siteName}`,
  description: () => publicDescription.value,
  ogTitle: () => publicHeading.value,
  ogDescription: () => publicDescription.value,
  ogImage: profile.useDefaultSeo ? `${config.public.siteUrl}/og/home/default.png` : undefined,
  ogUrl: () => `${config.public.siteUrl}/tags`,
  twitterCard: 'summary_large_image',
  twitterImage: profile.useDefaultSeo ? `${config.public.siteUrl}/og/home/default.png` : undefined,
})

useHead({
  link: [{ rel: 'canonical', href: `${config.public.siteUrl}/tags` }],
})

// Posts
const { data: postsData } = await useFetch<ApiPost[]>('/api/posts')
const posts = computed(() => (postsData.value ?? []).map(p => enhancePost(p)))
const publicTags = computed(() => {
  const hiddenNames = new Set([...EXCLUDED_TAGS, 'project', 'hero'])
  const locale = $getLocale()
  const counts = new Map<string, number>()

  for (const post of posts.value) {
    if (post.language !== locale) continue
    for (const tag of post.tags ?? []) {
      const key = tag.name.toLocaleLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }

  return tags.value
    .map(tag => ({ ...tag, count: counts.get(tag.name.trim().toLocaleLowerCase()) ?? 0 }))
    .filter(tag => tag.count > 0 && !hiddenNames.has(tag.name.trim().toLocaleLowerCase()))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map(tag => ({ ...tag, count: counts.get(tag.name.trim().toLocaleLowerCase()) ?? 0 }))
})

// Admin session + UI
const { user, loggedIn } = useUserSession()
const isAdmin = computed(() => loggedIn.value && user.value?.role === 'admin')
const siteEditMode = usePublicPageEditMode()
const isContentEditMode = computed(() => isAdmin.value && siteEditMode.value)
const route = useRoute()
const router = useRouter()
// Tag CRUD UI state
const tagDialogOpen = ref(false)
const editingTag = ref<ApiTag | null>(null)
const fields = ref<TagTranslations>({})
const generating = ref(false)
const reviewOpen = ref(false)
const canonicalName = computed(() => editingTag.value?.name || tagSlug(fields.value.title_en || ''))
const tagCategory = ref('')
const tagIcon = ref<string | null>(null)
const tagIconSvg = ref<string | null>(null)
const tagColor = ref<string | null>(null)
const saving = ref(false)

const confirmDialogOpen = ref(false)
const tagPendingDelete = ref<ApiTag | null>(null)
const deleting = ref(false)

const tagCounts = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = {}
  posts.value.forEach(p => {
    p.tags?.forEach(t => {
      counts[t.name] = (counts[t.name] || 0) + 1
    })
  })
  return counts
})

const directoryTags = computed(() => isAdmin.value ? tags.value.map(tag => ({ ...tag, count: tagCounts.value[tag.name] ?? 0 })) : publicTags.value)

function replaceTag(updated: ApiTag) {
  tags.value = tags.value.map(tag => tag.id === updated.id ? { ...tag, ...updated } : tag)
  tagStore.tags = tagStore.tags.map(tag => tag.id === updated.id ? { ...tag, ...updated } : tag)
}

function openNewTag() {
  openEditTag(null)
}

function openEditTag(tag: ApiTag | null) {
  editingTag.value = tag
  fields.value = tagTranslationFields(tag ?? {})
  tagCategory.value = tag?.category || ''
  tagIcon.value = tag?.icon || null
  tagIconSvg.value = tag?.icon_svg || null
  tagColor.value = tag?.color || null
  tagDialogOpen.value = true
}

function onPublicPageEditRequest(event: Event) {
  if (!isContentEditMode.value) return

  const target = (event as CustomEvent<PublicPageEditTarget>).detail
  const tagId = getPublicTagEditId(target)
  if (tagId === null) return

  const tag = tags.value.find(candidate => candidate.id === tagId)
  if (tag) openEditTag(tag)
}

watch(
  [() => route.query.editTag, tags, isContentEditMode],
  ([queryTagId, currentTags, editModeEnabled]) => {
    if (!import.meta.client || !editModeEnabled || typeof queryTagId !== 'string') return

    const tagId = Number(queryTagId)
    if (!Number.isSafeInteger(tagId)) return

    const tag = currentTags.find(candidate => candidate.id === tagId)
    if (!tag) return

    openEditTag(tag)
    const query = { ...route.query }
    delete query.editTag
    void router.replace({ query })
  },
  { immediate: true, flush: 'post' },
)

function onDeleteFromDirectory(tag: ApiTag) {
  tagPendingDelete.value = tag
  confirmDialogOpen.value = true
}

async function saveTag() {
  if (saving.value || generating.value || !canonicalName.value || !fields.value.title_en?.trim()) return
  saving.value = true
  const body = {
    ...tagTranslationFields(fields.value, editingTag.value ?? undefined),
    name: canonicalName.value,
    description: fields.value.description_en?.trim() || '',
    category: tagCategory.value.trim() || 'general',
    icon: tagIcon.value,
    icon_svg: tagIconSvg.value,
    color: tagColor.value,
  }
  try {
    if (editingTag.value) {
      const updated = await $fetch<ApiTag>(`/api/tags/${editingTag.value.id}`, { method: 'PUT', body })
      replaceTag(updated)
    } else {
      const created = await $fetch<ApiTag>('/api/tags', { method: 'POST', body })
      tags.value = [...tags.value, created].sort((a, b) => a.name.localeCompare(b.name))
      tagStore.clearCache()
      await tagStore.fetchTags(true).catch(() => {})
    }
    tagDialogOpen.value = false
  } catch (e: any) {
    alert(e?.statusCode === 409 ? $ts('pages.tags.duplicate') : e?.message)
  } finally {
    saving.value = false
  }
}

// Keyboard shortcut: Cmd/Ctrl + Enter to confirm tag dialog
function handleTagDialogKey(e: KeyboardEvent) {
  if (e.key !== 'Enter') return
  if (!(e.metaKey || e.ctrlKey)) return
  if (!tagDialogOpen.value) return
  e.preventDefault()
  if (!saving.value) saveTag()
}

watch(tagDialogOpen, (open) => {
  if (open) window.addEventListener('keydown', handleTagDialogKey)
  else window.removeEventListener('keydown', handleTagDialogKey)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleTagDialogKey)
  window.removeEventListener(PUBLIC_PAGE_EDIT_REQUEST_EVENT, onPublicPageEditRequest)
})

onMounted(() => window.addEventListener(PUBLIC_PAGE_EDIT_REQUEST_EVENT, onPublicPageEditRequest))

async function confirmDelete() {
  if (!tagPendingDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/tags/${tagPendingDelete.value.id}`, { method: 'DELETE' as any })
    tags.value = tags.value.filter(t => t.id !== tagPendingDelete.value?.id)
    tagPendingDelete.value = null
    confirmDialogOpen.value = false
  } catch (e) {
    console.error('Failed to delete tag', e)
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.page-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.page-enter-active {
  transition: opacity 280ms cubic-bezier(.2, 0, .2, 1), transform 280ms cubic-bezier(.2, 0, .2, 1);
}

.page-enter-to {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .page-enter-from,
  .page-enter-to,
  .page-enter-active {
    transition: none;
    transform: none;
  }
}
</style>

<style>
  @layer components {
  .site-tag-language-tabs {
    display: flex;
    width: fit-content;
    gap: 4px;
    padding: 3px;
    border: 1px solid var(--site-color-border);
    border-radius: 11px;
  }
  .site-tag-language-tabs button {
    min-height: 32px;
    padding: 4px 12px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--site-color-muted);
    cursor: pointer;
    font: inherit;
    font-size: 13px;
  }
  .site-tag-language-tabs button.is-active {
    background: var(--site-color-hover-background);
    color: var(--site-color-heading);
  }
  .site-tag-language-tabs button:focus-visible { outline: 2px solid var(--site-color-focus-ring); outline-offset: 2px; }
  }
@layer components {
  .site-tag-dialog-field:focus-visible {
    border-width: 2px !important;
    border-color: var(--site-color-focus-ring) !important;
    outline: none !important;
    box-shadow: none !important;
  }
  .site-shell .site-public-tags-footer .home-newsletter { margin-top: 120px; }
  .site-shell .site-tags-state { padding: 64px 0; }
  .site-shell .site-tags-state > div { width: min(700px, calc(100% - 32px)); margin-inline: auto; }
  .site-shell .site-tags-state h1 {
    margin: 0 0 12px;
    color: var(--site-color-heading);
    font-size: 32px;
    font-weight: 600;
    letter-spacing: -.03em;
  }
  .site-shell .site-tags-state > div > p:not(.site-tags-state-loading) { margin: 0 0 24px; color: var(--site-color-muted); }
  .site-shell .site-tags-state-loading { color: var(--site-color-muted); }
}
</style>
