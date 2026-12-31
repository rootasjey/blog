<template>
  <div v-if="post" class="min-h-screen site-post site-dynamic-post site-post-editor site-post-editor--post" :style="aiPanelDockStyle">
    <div v-if="error || successMessage" class="site-editor-feedback" :class="{ 'is-error': error }" :role="error ? 'alert' : 'status'">
      {{ error || successMessage }}
    </div>
    <!-- Floating action bar -->
    <PostEditorToolbar
      v-if="canEdit"
      :disabled="isRestoringRevision || proposalDecisionInProgress"
      :status="status"
      :language-options="languageOptions"
      :post-language="postLanguage"
      :has-cover="Boolean(post.image?.src)"
      :uploading-cover="coverUploading"
      :exporting-zip="exportingZip"
      :can-undo="canUndo"
      :can-redo="canRedo"
      :show-proposals="showProposals"
      :pending-proposals="pendingProposals"
      @open-history="historyPanel?.openHistory()"
      @open-proposals="proposalsOpen = true"
      @undo="undoEditor"
      @redo="redoEditor"
      @view-post="viewPost"
      @change-status="status = $event"
      @change-language="updatePostLanguage"
      @open-translations="translationsDialogOpen = true"
      @edit-slug="openSlugDialog"
      @delete-post="openDeleteDialog"
      @export-zip="exportPostZipFile"
      @export-json="exportPost"
      @replace-cover="triggerFileInput"
      @import-cover-url="openCoverUrlDialog"
      @delete-cover="openDeleteCoverDialog"
    >
      <EditSlugDialog
        v-model="isSlugDialogOpen"
        v-model:slugCandidate="slugCandidate"
        :slug="slug"
        :slugCheckLoading="slugCheckLoading"
        :slugTaken="slugTaken"
        :slugCheckMessage="slugCheckMessage"
        :error="error"
        @save="saveSlug"
      />
    </PostEditorToolbar>

    <!-- Hero / Title / Meta extracted to component -->
    <PostMetadataEditor
      v-if="canEdit"
      :name="name"
      :description="description"
      :post-id="post?.id || null"
      :tags="postTags"
      @update:name="name = $event"
      @update:description="description = $event"
      @update:tags="onTagsUpdated"
    />

    <EditorPostCoverEditor
      v-if="post && canEdit"
      ref="coverEditor"
      :post="post"
      :identifier="identifier"
      @delete-request="openDeleteCoverDialog"
      @feedback="onCoverFeedback"
      @uploading="coverUploading = $event"
    />
    <EditorPostCoverUrlDialog
      v-if="post && canEdit"
      ref="coverUrlDialog"
      :post="post"
      :identifier="identifier"
      @feedback="onCoverFeedback"
    />

    <!-- Editable content follows the same reading column as the public post. -->
    <article class="site-post-content site-editor-body">
      <div class="container">
        <div class="site-post-reading-column site-editor-canvas">
          <PostContent
            v-if="canEdit"
            :content="articleContent"
            :editable="!isRestoringRevision && !proposalDecisionInProgress"
            keep-editor-mounted
            :ai-enabled="aiEnabled && !isRestoringRevision && !proposalDecisionInProgress"
            :ai-loading="aiLoading || isRestoringRevision || proposalDecisionInProgress"
            :on-ai-command="startAI"
            :on-configure-models="openAiProviderDialog"
            @update:content="onEditorUpdate"
            @editor-ready="onEditorReady"
          />
          <div v-if="canEdit" class="site-editor-save-status">
            <span v-if="savingArticle || savingMetadata" class="i-lucide-loader animate-spin text-sm" aria-hidden />
            <span v-if="savingArticle || savingMetadata">{{ $ts('pages.postEditor.autosaving') }}</span>
            <template v-else-if="autosaveFailed">
              <span role="status">{{ $ts('pages.postEditor.autosaveFailed') }}</span>
              <NButton btn="ghost-gray" size="xs" @click="retryAutosave">{{ $ts('pages.postEditor.retry') }}</NButton>
            </template>
            <span v-else-if="lastArticleSavedAt">{{ $ts('pages.postEditor.saved', { timeAgo }) }}</span>
          </div>
          <EditorPostRevisionHistory
            ref="historyPanel"
            v-if="canEdit"
            :identifier="identifier"
            :content-revision="post.contentRevision ?? 0"
            :before-restore="prepareRevisionRestore"
            :after-restore="onRevisionRestored"
            @restore-state="onRevisionRestoreStateChange"
          />
          <PostProposalsPanel
            v-if="showProposals"
            :key="identifier"
            v-model:open="proposalsOpen"
            :dialog="canEdit"
            @pending-count="pendingProposals = $event"
            :identifier="identifier"
            :current-article="articleContent"
            :base-revision="post.contentRevision ?? 0"
            :can-submit="Boolean(post.canPropose)"
            :can-decide="Boolean(post.canDecideProposals)"
            :before-decision="prepareProposalDecision"
            :after-decision="finishProposalDecision"
          />
        </div>
      </div>
    </article>

    <section class="site-post-end site-editor-end">
      <div class="container">
        <PostAuthorsEditor
          v-if="post"
          :post-identifier="post.slug"
          :owner-id="post.user?.id || 0"
          :model-value="post.authors ?? []"
          @update:model-value="post.authors = $event"
        >
          <template #meta>
            <time>{{ formatPostDate(post.publishedAt || post.createdAt) }}</time>
            <span aria-hidden="true">·</span>
            <span>{{ enhancedPost.readingTime }}</span>
          </template>
        </PostAuthorsEditor>
      </div>
    </section>

    <transition name="fade">
      <button
        v-if="aiSession && aiPanelCollapsed"
        ref="aiPanelToggle"
        type="button"
        class="site-editor-ai-session-toggle"
        aria-expanded="false"
        @click="expandAiPanel"
      >
        <span class="i-lucide-sparkles" aria-hidden="true" />
        {{ $ts('pages.postEditor.showAiActions') }}
      </button>
      <section
        v-else-if="aiSession"
        id="post-editor-ai-actions"
        ref="aiSessionPanel"
        class="site-editor-ai-session"
        :class="{ 'is-anchored': aiPanelAnchored }"
        :style="aiPanelStyle"
        :aria-label="$ts('pages.postEditor.aiSuggestionReady')"
        aria-live="polite"
      >
        <div class="flex items-center justify-between gap-2 px-4 pt-3">
          <div class="flex items-center gap-2 font-semibold text-sm">
            <span class="i-lucide-sparkles text-[var(--site-color-accent)]" />
            <span>{{ aiStatus === 'streaming' ? $ts('pages.postEditor.aiWriting') : $ts('pages.postEditor.aiSuggestionReady') }}</span>
          </div>
          <NBadge badge="soft" class="site-editor-ai-status">{{ aiStatus === 'streaming' ? $ts('pages.postEditor.streaming') : $ts('common.preview') }}</NBadge>
          <NButton
            btn="ghost-gray"
            size="xs"
            class="site-editor-ai-session-close"
            :aria-label="$ts('pages.postEditor.hideAiActions')"
            :title="$ts('pages.postEditor.hideAiActions')"
            @click="collapseAiPanel"
          >
            <span class="i-lucide-x" aria-hidden="true" />
          </NButton>
        </div>
        <div class="site-editor-ai-actions px-4 py-3">
          <NButton btn="ghost-gray" size="xs" :disabled="aiLoading" @click="retryAI">{{ $ts('pages.postEditor.retry') }}</NButton>
          <NButton btn="ghost-gray" size="xs" :disabled="aiLoading" @click="revertAI">{{ $ts('pages.postEditor.revert') }}</NButton>
          <NButton btn="solid-black" size="xs" :disabled="aiLoading || aiStatus === 'streaming'" @click="commitAiDraft">{{ $ts('pages.postEditor.applyChanges') }}</NButton>
        </div>
      </section>
    </transition>

    <AiProviderDialog
      v-model:open="aiProviderDialogOpen"
      v-model:provider="aiProvider"
    />

    <PostEditorDialogs
      v-if="post && canEdit"
      v-model:translations-open="translationsDialogOpen"
      v-model:translate-open="translateDialogOpen"
      v-model:translate-target-language="translateTargetLanguage"
      v-model:delete-post-open="confirmDeleteDialogOpen"
      v-model:delete-cover-open="confirmDeleteCoverOpen"
      :post-id="post.id"
      :current-language="post.language"
      :language-options="languageOptions"
      :source-language="sourceLanguage"
      :source-language-label="sourceLanguageLabel"
      :ai-loading="aiLoading"
      :delete-post-loading="deletePostLoading"
      :delete-cover-loading="deleteCoverLoading"
      @translation-created="onTranslationCreated"
      @confirm-translate="confirmTranslate"
      @cancel-translate="cancelTranslateDialog"
      @confirm-delete-post="performDeletePost"
      @confirm-delete-cover="confirmDeleteCover"
    />

  </div>
</template>

<script setup lang="ts">
import type { Post } from '~~/shared/types/post'
import type { ApiTag } from '~~/shared/types/tags'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTimeAgo } from '@vueuse/core'
import type { AILength, AICommand } from '~/composables/useAIWriter'
import PostContent from '~/components/PostContent.vue'
import PostMetadataEditor from '~/components/PostMetadataEditor.vue'
import PostAuthorsEditor from '~/components/PostAuthorsEditor.vue'
import { usePost } from '~/composables/usePost'
import { usePostsApi } from '~/composables/usePostsApi'
import { useSlugValidation } from '~/composables/useSlugValidation'
import { usePostAI } from '~/composables/usePostAI'
import { useAISettings } from '~/composables/useAISettings'
import { deriveSlugFromName } from '~/utils/slug'
import { useTagStore } from '~/stores/tags'
import { useAIWriter } from '~/composables/useAIWriter'
import AiProviderDialog from '~/components/editor/AiProviderDialog.vue'
import PostEditorDialogs from '~/components/editor/PostEditorDialogs.vue'
import PostEditorToolbar from '~/components/editor/PostEditorToolbar.vue'
import PostProposalsPanel from '~/components/editor/PostProposalsPanel.vue'

const route = useRoute()
const router = useRouter()
const identifier = computed(() => route.params.identifier as string)

const { user } = useUserSession()
const { enhancePost, formatPostDate } = usePost()
const tagStore = useTagStore()
const { fetchPost: fetchPostApi, updatePost, updateArticle, deletePost: deletePostApi, deleteCover, exportPostZip } = usePostsApi()
const { streamSuggestion, cancel } = useAIWriter()

const post = ref<Post | null>(null)
const historyPanel = ref<{ openHistory: () => Promise<void> } | null>(null)
const proposalsOpen = ref(false)
const pendingProposals = ref(0)
const showProposals = computed(() => Boolean(post.value?.canPropose || post.value?.canDecideProposals))
const canEdit = computed(() => Boolean(post.value?.canEdit))
const postTags = ref<ApiTag[]>([])
const loading = ref(true)
const saving = ref(false)
const savingArticle = ref(false)
const isRestoringRevision = ref(false)
const savingMetadata = ref(false)
const metadataReady = ref(false)
const metadataDirty = ref(false)
const articleDirty = ref(false)
const proposalDecisionInProgress = ref(false)
const metadataSaveFailed = ref(false)
const articleSaveFailed = ref(false)
const autosaveFailed = computed(() => metadataSaveFailed.value || articleSaveFailed.value)
const lastArticleSavedAt = ref<number | null>(null)
const rawTimeAgo = useTimeAgo(computed(() => lastArticleSavedAt.value ?? 0))
const timeAgo = computed(() => (lastArticleSavedAt.value ? rawTimeAgo.value : ''))
let articleSpinnerTimer: ReturnType<typeof setTimeout> | null = null
let articleSaveTimer: ReturnType<typeof setTimeout> | null = null
let metadataSaveTimer: ReturnType<typeof setTimeout> | null = null
let articleSavePromise: Promise<boolean> | null = null
let metadataSavePromise: Promise<boolean> | null = null
const error = ref('')
const successMessage = ref('')
const exportingZip = ref(false)

// Delete confirmations (use Una UI dialogs instead of window.confirm)
const confirmDeleteDialogOpen = ref(false)
const deletePostLoading = ref(false)
const confirmDeleteCoverOpen = ref(false)
const deleteCoverLoading = ref(false)

const name = ref('')
const description = ref('')
const slug = ref('')
const status = ref<'draft' | 'published' | 'archived'>('draft')
const articleContent = ref({})

const runtimeConfig = useRuntimeConfig()
const aiEnabled = computed(() => runtimeConfig.public?.features?.aiWriter === true)
const aiLength = ref<AILength>('medium')
const { provider: aiProvider, getModelForAction } = useAISettings()
const aiProviderDialogOpen = ref(false)

const editor = ref<any | null>(null)

async function persistArticle(content: object) {
  if (!post.value) return false

  articleSpinnerTimer = setTimeout(() => {
    savingArticle.value = true
  }, 300)

  error.value = ''
  successMessage.value = ''

  try {
    const result = await updateArticle(identifier.value, content, post.value.contentRevision ?? 0)
    post.value.contentRevision = result.revision
    lastArticleSavedAt.value = Date.now()
    articleSaveFailed.value = false
    if (articleContent.value === content) articleDirty.value = false
    return true
  } catch (e: any) {
    articleSaveFailed.value = true
    error.value = e?.data?.message || 'Failed to save article content'
    console.error('Failed to save article:', e)
    return false
  } finally {
    if (articleSpinnerTimer) {
      clearTimeout(articleSpinnerTimer)
      articleSpinnerTimer = null
    }
    setTimeout(() => (savingArticle.value = false), 120)
  }
}

async function saveArticle(content: object) {
  if (articleSavePromise) {
    await articleSavePromise
    if (!articleDirty.value) return true
    content = articleContent.value
  }

  const request = persistArticle(content)
  articleSavePromise = request
  try {
    return await request
  } finally {
    if (articleSavePromise === request) articleSavePromise = null
  }
}

function scheduleArticleSave(content: object) {
  if (articleSaveTimer) clearTimeout(articleSaveTimer)
  articleSaveTimer = setTimeout(() => {
    articleSaveTimer = null
    void saveArticle(content)
  }, 700)
}

async function flushArticleSave() {
  if (articleSaveTimer) clearTimeout(articleSaveTimer)
  articleSaveTimer = null
  if (articleSavePromise) await articleSavePromise
  if (!articleDirty.value) return true
  return saveArticle(articleContent.value)
}

async function prepareProposalDecision() {
  proposalDecisionInProgress.value = true
  return flushArticleSave()
}

function finishProposalDecision() {
  proposalDecisionInProgress.value = false
}

async function onRevisionRestored() {
  if (!await fetchPost()) return false
  return true
}

async function prepareRevisionRestore() {
  if (!post.value) return null
  if (proposalDecisionInProgress.value) return null
  if (aiSession.value || aiLoading.value) await cancelAI()
  if (articleDirty.value && !(await flushArticleSave())) return null
  return post.value.contentRevision ?? 0
}

const coverUploading = ref(false)
const coverEditor = ref<{ triggerFileInput: () => void } | null>(null)
const coverUrlDialog = ref<{ open: () => void } | null>(null)
const triggerFileInput = () => coverEditor.value?.triggerFileInput()
const openCoverUrlDialog = () => coverUrlDialog.value?.open()

const enhancedPost = computed(() => (post.value ? enhancePost(post.value) : ({ readingTime: '—' } as any)))
const isNumericIdentifier = computed(() => /^\d+$/.test(String(identifier.value)))

const { $ts, $getLocale } = useI18n()
const languageOptions = [
  { value: 'en', label: $ts('pages.postEditor.en') },
  { value: 'fr', label: $ts('pages.postEditor.fr') },
  { value: 'es', label: $ts('pages.postEditor.es') },
  { value: 'de', label: $ts('pages.postEditor.de') },
  { value: 'it', label: $ts('pages.postEditor.it') },
]
const sourceLanguage = computed(() => post.value?.language || 'en')
const sourceLanguageLabel = computed(() => languageOptions.find(o => o.value === sourceLanguage.value)?.label || sourceLanguage.value)
const postLanguage = computed(() => post.value?.language || 'en')
const translateDialogOpen = ref(false)
const translationsDialogOpen = ref(false)
const translateTargetLanguage = ref('en')
const pendingAICommand = ref<AICommand | null>(null)
const aiPanelCollapsed = ref(false)
const aiSessionPanel = ref<HTMLElement | null>(null)
const aiPanelToggle = ref<HTMLButtonElement | null>(null)
const aiPanelAnchored = ref(false)
const aiPanelStyle = ref<Record<string, string>>({})
const aiVisualViewportInset = ref(0)
const aiPanelDockStyle = computed(() => ({
  '--site-editor-visual-keyboard-inset': `${aiVisualViewportInset.value}px`,
}))

const {
  aiLoading,
  aiError,
  aiSession,
  aiStatus,
  startAI: startAIInternal,
  commitAiDraft,
  retryAI,
  revertAI,
  cancelAI,
} = usePostAI({
  editor,
  identifier,
  aiEnabled,
  aiLength,
  aiProvider,
  getModelForAction,
  sourceLanguage,
  streamSuggestion,
  cancelStream: cancel,
  articleContent,
  onAutosave: (content) => {
    articleDirty.value = true
    scheduleArticleSave(content as object)
  },
})

let aiPanelPositionRun = 0
const updateAiPanelPosition = async () => {
  const run = ++aiPanelPositionRun
  if (!aiSession.value || aiPanelCollapsed.value || !aiSessionPanel.value || window.innerWidth < 1024) {
    aiPanelAnchored.value = false
    aiPanelStyle.value = {}
    return
  }

  const editorView = editor.value?.view
  const canvas = document.querySelector<HTMLElement>('.site-editor-canvas .ProseMirror')
  const toolbar = document.querySelector<HTMLElement>('.site-editor-toolbar')
  if (!editorView || !canvas || !toolbar) {
    aiPanelAnchored.value = false
    aiPanelStyle.value = {}
    return
  }

  let anchor: { left: number; top: number; bottom: number }
  try {
    anchor = editorView.coordsAtPos(aiSession.value.insertionFrom)
  } catch {
    aiPanelAnchored.value = false
    aiPanelStyle.value = {}
    return
  }

  const canvasRect = canvas.getBoundingClientRect()
  const toolbarRect = toolbar.getBoundingClientRect()
  const margin = 16
  const panelWidth = Math.min(320, window.innerWidth - margin * 2)
  const leftOfCanvas = canvasRect.left - panelWidth - margin
  const rightOfCanvas = canvasRect.right + margin
  const left = leftOfCanvas >= margin
    ? leftOfCanvas
    : rightOfCanvas + panelWidth <= window.innerWidth - margin
      ? rightOfCanvas
      : null
  const visible = anchor.bottom > 72 && anchor.top < toolbarRect.top - margin

  if (left === null || !visible) {
    aiPanelAnchored.value = false
    aiPanelStyle.value = {}
    return
  }

  aiPanelAnchored.value = true
  aiPanelStyle.value = {
    left: `${left}px`,
    top: `${Math.max(anchor.top, 72)}px`,
  }
  await nextTick()
  if (run !== aiPanelPositionRun || !aiSessionPanel.value) return

  const panelRect = aiSessionPanel.value.getBoundingClientRect()
  const maxTop = toolbar.getBoundingClientRect().top - panelRect.height - margin
  if (maxTop < 72) {
    aiPanelAnchored.value = false
    aiPanelStyle.value = {}
    return
  }
  aiPanelStyle.value = { ...aiPanelStyle.value, top: `${Math.min(Math.max(anchor.top, 72), maxTop)}px` }
}

const collapseAiPanel = async () => {
  aiPanelCollapsed.value = true
  await nextTick()
  aiPanelToggle.value?.focus()
}

const expandAiPanel = async () => {
  aiPanelCollapsed.value = false
  await nextTick()
  aiSessionPanel.value?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  updateAiPanelPosition()
}

watch(aiSession, async (session) => {
  if (!session) {
    aiPanelCollapsed.value = false
    return
  }
  aiPanelCollapsed.value = false
  await nextTick()
  updateAiPanelPosition()
})

let editorScrollContainer: HTMLElement | null = null
const updateVisualViewportInset = () => {
  const viewport = window.visualViewport
  aiVisualViewportInset.value = viewport
    ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    : 0
  updateAiPanelPosition()
}
onMounted(() => {
  editorScrollContainer = document.querySelector('.site-shell > main')
  editorScrollContainer?.addEventListener('scroll', updateAiPanelPosition, { passive: true })
  window.addEventListener('resize', updateAiPanelPosition)
  window.visualViewport?.addEventListener('resize', updateVisualViewportInset)
  window.visualViewport?.addEventListener('scroll', updateVisualViewportInset)
  updateVisualViewportInset()
})
onBeforeUnmount(() => {
  editorScrollContainer?.removeEventListener('scroll', updateAiPanelPosition)
  window.removeEventListener('resize', updateAiPanelPosition)
  window.visualViewport?.removeEventListener('resize', updateVisualViewportInset)
  window.visualViewport?.removeEventListener('scroll', updateVisualViewportInset)
})

const { 
  slugCandidate, 
  slugCheckLoading, 
  slugTaken, 
  slugCheckMessage, 
  setSlugCandidate, 
  reset: resetSlugValidation
} = useSlugValidation({
  currentSlug: () => slug.value,
  postId: () => post.value?.id,
})

const isSlugDialogOpen = ref(false)

const onEditorReady = (ed: any) => {
  editor.value = ed
}

const undoEditor = () => {
  if (!editor.value || isRestoringRevision.value) return
  try {
    editor.value.chain().focus().undo().run()
  } catch (e) {
    console.warn('Undo not available', e)
  }
}

const redoEditor = () => {
  if (!editor.value || isRestoringRevision.value) return
  try {
    editor.value.chain().focus().redo().run()
  } catch (e) {
    console.warn('Redo not available', e)
  }
}

const guessTargetLanguage = () => {
  const alt = languageOptions.find(o => o.value !== sourceLanguage.value)
  return alt?.value || 'en'
}

const startAI = async (command: AICommand) => {
  if (typeof command !== 'string' && command.action === 'translate' && !command.targetLanguage) {
    pendingAICommand.value = command
    translateTargetLanguage.value = guessTargetLanguage()
    translateDialogOpen.value = true
    return
  }

  await startAIInternal(command)
}

function openAiProviderDialog() {
  aiProviderDialogOpen.value = true
}

watch(aiError, (msg) => {
  if (!msg) return
  useToast().toast({ title: $ts('pages.postEditor.aiError'), description: msg, toast: 'danger' })
})

const confirmTranslate = async () => {
  const cmd = pendingAICommand.value

  // Ensure we have an object command (not a string literal) and it's a translate action
  if (!cmd || typeof cmd === 'string' || cmd.action !== 'translate') {
    translateDialogOpen.value = false
    pendingAICommand.value = null
    return
  }

  const payload: AICommand = {
    action: 'translate',
    targetLanguage: translateTargetLanguage.value,
    sourceLanguage: cmd.sourceLanguage || sourceLanguage.value,
  }

  translateDialogOpen.value = false
  pendingAICommand.value = null
  await startAIInternal(payload)
}

const cancelTranslateDialog = () => {
  translateDialogOpen.value = false
  pendingAICommand.value = null
}

const canUndo = computed(() => !isRestoringRevision.value && Boolean(editor.value?.can().undo()))
const canRedo = computed(() => !isRestoringRevision.value && Boolean(editor.value?.can().redo()))

function onRevisionRestoreStateChange(restoring: boolean) {
  isRestoringRevision.value = restoring
}

const openSlugDialog = () => {
  setSlugCandidate(slug.value || '')
  isSlugDialogOpen.value = true
}

watch(isSlugDialogOpen, (open) => {
  if (!open) {
    resetSlugValidation()
    error.value = ''
  }
})

const saveSlug = async () => {
  if (!post.value || !slugCandidate.value) return

  if (!await flushMetadataSave()) return

  saving.value = true
  error.value = ''
  try {
    const res = await updatePost(identifier.value, { slug: slugCandidate.value })

    if (res?.post) {
      post.value = res.post
      slug.value = res.post.slug
      postTags.value = res.post.tags ?? postTags.value
    } else {
      slug.value = slugCandidate.value
    }

    successMessage.value = 'Slug updated successfully'
    setTimeout(() => (successMessage.value = ''), 3000)
    isSlugDialogOpen.value = false

    if (!isNumericIdentifier.value && post.value?.slug) {
      await router.replace(localizedPath(`/posts/edit/${post.value.slug}`, $getLocale()))
    }
  } catch (e: any) {
    error.value = e?.data?.message || 'Failed to update slug'
    console.error('Failed to update slug:', e)
  } finally {
    saving.value = false
  }
}

const fetchPost = async () => {
  loading.value = true
  metadataReady.value = false
  error.value = ''

  try {
    const data = await fetchPostApi(identifier.value)
    post.value = data

    if (!data.canEdit && !data.canPropose) {
      error.value = 'You are not authorized to edit this post'
      router.push(localizedPath('/posts', $getLocale()))
      return false
    }

    name.value = data.name
    description.value = data.description || ''
    slug.value = data.slug
    status.value = data.status
    articleContent.value = data.article || {}
    postTags.value = data.tags ?? []
    tagStore.fetchTags().catch(() => {})
    await nextTick()
    metadataDirty.value = false
    articleDirty.value = false
    metadataReady.value = true
    return true
  } catch (e: any) {
    error.value = e?.data?.message || 'Failed to load post'
    console.error('Failed to load post:', e)
    return false
  } finally {
    loading.value = false
  }
}

const onTagsUpdated = (tags: ApiTag[]) => {
  postTags.value = tags
  if (post.value) post.value.tags = tags
}

const persistMetadata = async () => {
  if (!post.value) return false

  savingMetadata.value = true
  error.value = ''
  const payload = {
    name: name.value,
    description: description.value,
    slug: slug.value,
    status: status.value,
  }

  try {
    const res = await updatePost(identifier.value, payload)

    if (res?.post) {
      post.value = res.post
      postTags.value = res.post.tags ?? postTags.value
      const metadataStillMatches = name.value === payload.name
        && description.value === payload.description
        && slug.value === payload.slug
        && status.value === payload.status
      if (metadataStillMatches) {
        slug.value = res.post.slug
        metadataDirty.value = false
      }
      lastArticleSavedAt.value = Date.now()
      metadataSaveFailed.value = false
      if (!isNumericIdentifier.value && payload.slug !== res.post.slug) {
        await router.replace(localizedPath(`/posts/edit/${res.post.slug}`, $getLocale()))
      }
      return true
    }
    metadataSaveFailed.value = true
    return false
  } catch (e: any) {
    metadataSaveFailed.value = true
    error.value = e?.data?.message || 'Failed to update post metadata'
    console.error('Failed to update post:', e)
    return false
  } finally {
    savingMetadata.value = false
  }
}

async function saveMetadata() {
  if (!metadataDirty.value) return true
  if (metadataSavePromise) {
    await metadataSavePromise
    if (!metadataDirty.value) return true
  }

  const request = persistMetadata()
  metadataSavePromise = request
  try {
    return await request
  } finally {
    if (metadataSavePromise === request) metadataSavePromise = null
  }
}

function scheduleMetadataSave() {
  if (metadataSaveTimer) clearTimeout(metadataSaveTimer)
  metadataSaveTimer = setTimeout(() => {
    metadataSaveTimer = null
    void saveMetadata()
  }, 700)
}

async function flushMetadataSave() {
  if (metadataSaveTimer) clearTimeout(metadataSaveTimer)
  metadataSaveTimer = null
  if (metadataSavePromise) await metadataSavePromise
  if (!metadataDirty.value) return true
  return saveMetadata()
}

watch([name, description, slug, status], () => {
  if (!metadataReady.value) return
  const savedPost = post.value
  if (!savedPost) return
  if (name.value === savedPost.name
    && description.value === (savedPost.description || '')
    && slug.value === savedPost.slug
    && status.value === savedPost.status) return
  metadataDirty.value = true
  scheduleMetadataSave()
})

async function viewPost() {
  if (!post.value) return

  if (!await flushMetadataSave()) return
  if (!await flushArticleSave()) return

  await router.push(localizedPath(`/posts/${post.value.slug}`, $getLocale()))
}

async function retryAutosave() {
  if (!await flushMetadataSave()) return
  await flushArticleSave()
}

onBeforeUnmount(() => {
  if (articleSaveTimer) clearTimeout(articleSaveTimer)
  if (metadataSaveTimer) clearTimeout(metadataSaveTimer)
  if (articleSpinnerTimer) clearTimeout(articleSpinnerTimer)
})

const onTranslationCreated = (newPostId: number) => {
  useToast().toast({
    title: $ts('editor.translationsManager.createSuccess'),
    toast: 'success',
  })
}

async function updatePostLanguage(lang: string) {
  if (!post.value) return
  try {
    await $fetch(`/api/posts/${identifier.value}`, {
      method: 'PUT',
      body: { language: lang },
    })
    if (post.value) post.value.language = lang
    useToast().toast({
      title: `Language changed to ${lang.toUpperCase()}`,
      toast: 'success',
    })
  } catch (e: any) {
    useToast().toast({
      title: 'Failed to update language',
      description: e?.data?.message || '',
      toast: 'danger',
    })
  }
}

// Open the delete-post confirmation dialog
const openDeleteDialog = () => {
  confirmDeleteDialogOpen.value = true
}

// Perform the deletion after the user confirms
const performDeletePost = async () => {
  if (!post.value) return
  deletePostLoading.value = true
  error.value = ''

  try {
    await deletePostApi(identifier.value)
    confirmDeleteDialogOpen.value = false
    router.push(localizedPath('/posts', $getLocale()))
  } catch (e: any) {
    error.value = e?.data?.message || 'Failed to delete post'
    console.error('Failed to delete post:', e)
  } finally {
    deletePostLoading.value = false
  }
} 

const exportPost = async () => {
  if (!post.value) return

  try {
    const exportData = {
      exportedAt: new Date().toISOString(),
      post: {
        ...post.value,
        article: articleContent.value ?? post.value.article ?? {},
      },
    }

    const json = JSON.stringify(exportData, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const filenameSlug = slug.value || post.value.slug || `post-${post.value.id || 'export'}`
    a.download = `${filenameSlug}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)

    successMessage.value = 'Post exported'
    setTimeout(() => (successMessage.value = ''), 3000)
  } catch (e: any) {
    error.value = e?.message || 'Failed to export post'
    console.error('Failed to export post:', e)
  }
}

const exportPostZipFile = async () => {
  if (!post.value) return
  exportingZip.value = true
  try {
    const blobRes = await exportPostZip(identifier.value)
    const url = URL.createObjectURL(blobRes)
    const a = document.createElement('a')
    a.href = url
    const filenameSlug = slug.value || post.value.slug || `post-${post.value.id || 'export'}`
    a.download = `${filenameSlug}.zip`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    successMessage.value = 'Post exported (ZIP)'
    setTimeout(() => (successMessage.value = ''), 3000)
  } catch (e: any) {
    error.value = e?.message || 'Failed to export ZIP'
    console.error('Failed to export ZIP:', e)
  } finally {
    exportingZip.value = false
  }
}

watch(name, (newName) => {
  if (!slug.value || slug.value === post.value?.slug) {
    slug.value = deriveSlugFromName(newName)
  }
})

const onEditorUpdate = (json: object) => {
  if (isRestoringRevision.value || proposalDecisionInProgress.value) return
  articleContent.value = json
  if (aiStatus.value === 'streaming') return
  articleDirty.value = true
  scheduleArticleSave(json)
}

const onCoverFeedback = (kind: 'success' | 'error', message: string) => {
  error.value = kind === 'error' ? message : ''
  successMessage.value = kind === 'success' ? message : ''
  if (kind === 'success') setTimeout(() => (successMessage.value = ''), 3000)
}

const openDeleteCoverDialog = () => {
  if (!post.value?.image?.src) return
  confirmDeleteCoverOpen.value = true
}

const confirmDeleteCover = async () => {
  if (!post.value?.image?.src) {
    confirmDeleteCoverOpen.value = false
    return
  }

  deleteCoverLoading.value = true
  error.value = ''
  try {
    await deleteCover(String(identifier.value))
    if (post.value?.image) {
      post.value.image.src = ''
      post.value.image.alt = ''
      post.value.image.ext = ''
      post.value.image.loop = true
    }
    successMessage.value = $ts('pages.postEditor.coverRemoved')
    setTimeout(() => (successMessage.value = ''), 3000)
    confirmDeleteCoverOpen.value = false
  } catch (e: any) {
    error.value = e?.message || 'Failed to remove cover image'
    console.error('Failed to remove cover image:', e)
  } finally {
    deleteCoverLoading.value = false
  }
} 

onMounted(() => {
  fetchPost()
})
</script>

<style>
@layer components {

.dropdown-menu-group button {
  font-weight: 500;
}
.dropdown-menu-sub-content button {
  font-weight: 500;
}

/* Auto resizing for the post description NInput */
.description-input textarea {
  overflow: hidden; /* prevent scrollbars so we can size by content */
  resize: none; /* disable manual dragging */
}
}
</style>
