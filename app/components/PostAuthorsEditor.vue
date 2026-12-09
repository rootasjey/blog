<template>
  <div class="site-editor-authors-component">
    <section class="site-post-author-card site-editor-byline site-editor-authors-panel">
      <button ref="authorsTrigger" type="button" class="site-editor-authors-trigger" @click="dialogOpen = true">
        <span class="site-editor-authors-summary">
          <span class="site-editor-authors-avatars" aria-hidden="true">
            <template v-for="author in visibleAuthors" :key="author.id">
              <NuxtImg
                v-if="author.avatar"
                provider="hubblob"
                :src="author.avatar"
                alt=""
                width="32"
                height="32"
                class="site-editor-byline-avatar"
              />
              <span v-else class="site-editor-author-fallback">{{ author.name.slice(0, 1).toUpperCase() }}</span>
            </template>
            <span v-if="remainingAuthors" class="site-editor-author-overflow">+{{ remainingAuthors }}</span>
          </span>
          <span class="site-editor-author-copy">
            <span class="site-editor-byline-name">{{ $ts('pages.postEditor.articleAuthors') }}</span>
            <span class="site-editor-autosave-status">{{ $ts('pages.postEditor.autosaveEnabled') }}</span>
            <span class="site-editor-authors-names">{{ authorNames }}</span>
          </span>
        </span>
        <span class="site-editor-authors-edit">
          <NIcon name="i-lucide-pencil" aria-hidden="true" />
          <span>{{ $ts('pages.postEditor.editAuthors') }}</span>
        </span>
      </button>

      <div class="site-editor-end-meta">
        <slot name="meta" />
      </div>
    </section>

    <div v-if="saveError && !dialogOpen" class="site-editor-authors-error" role="alert">
      <span>{{ saveError }}</span>
      <button type="button" class="site-editor-authors-retry" :disabled="saving" @click="retrySaveAuthors">
        {{ $ts('pages.postEditor.retryAuthors') }}
      </button>
    </div>

    <template v-if="isMobile">
    <NDrawer
      v-model:open="dialogOpen"
      :title="$ts('pages.postEditor.articleAuthors')"
      :description="$ts('pages.postEditor.authorsHelp')"
      placement="bottom"
      class="site-editor-authors-drawer"
    >
      <template #header>
        <div class="site-editor-authors-overlay-header">
          <NDrawerTitle class="site-editor-authors-title">{{ $ts('pages.postEditor.articleAuthors') }}</NDrawerTitle>
          <NDrawerClose />
        </div>
      </template>
      <template #body>
        <div class="site-editor-authors-overlay-body">
          <NDrawerDescription class="site-editor-authors-help">{{ $ts('pages.postEditor.authorsHelp') }}</NDrawerDescription>
          <p class="site-editor-authors-limit">{{ $ts('pages.postEditor.authorsLimit', { count: selectedIds.length, max: MAX_AUTHORS }) }}</p>
          <div v-if="loadingError" class="site-editor-authors-status" role="alert">{{ loadingError }}</div>
          <div v-else class="site-editor-authors-list" role="group" :aria-label="$ts('pages.postEditor.articleAuthors')">
            <button
              v-for="author in authors"
              :key="author.id"
              type="button"
              class="site-editor-author-option"
              :class="{ 'is-selected': selectedIds.includes(author.id) }"
              :aria-pressed="selectedIds.includes(author.id)"
              :disabled="saving || author.id === ownerId || (!selectedIds.includes(author.id) && selectedIds.length >= MAX_AUTHORS)"
              @click="toggleAuthor(author.id)"
            >
              <NuxtImg
                v-if="author.avatar"
                provider="hubblob"
                :src="author.avatar"
                alt=""
                width="40"
                height="40"
                loading="lazy"
                class="site-editor-author-option-avatar"
              />
              <span v-else class="site-editor-author-option-avatar site-editor-author-initial" aria-hidden="true">{{ author.name.slice(0, 1).toUpperCase() }}</span>
              <span class="site-editor-author-copy">
                <span class="site-editor-author-option-name">{{ author.name }}</span>
                <span v-if="author.id === ownerId" class="site-editor-owner-label">{{ $ts('pages.postEditor.articleOwner') }}</span>
              </span>
              <NIcon v-if="selectedIds.includes(author.id)" name="i-ph-check" aria-hidden="true" class="site-editor-author-check" />
            </button>
          </div>
          <span v-if="saving" class="site-editor-authors-status" role="status">{{ $ts('pages.postEditor.savingAuthors') }}</span>
          <div v-else-if="saveError" class="site-editor-authors-error" role="alert">
            <span>{{ saveError }}</span>
            <button type="button" class="site-editor-authors-retry" :disabled="saving" @click="retrySaveAuthors">
              {{ $ts('pages.postEditor.retryAuthors') }}
            </button>
          </div>
        </div>
      </template>
    </NDrawer>
  </template>

  <template v-else>
    <NDialog v-model:open="dialogOpen">
      <NDialogContent class="site-editor-authors-dialog max-w-lg">
        <NDialogHeader>
          <NDialogTitle class="site-editor-authors-title">{{ $ts('pages.postEditor.articleAuthors') }}</NDialogTitle>
        </NDialogHeader>
        <div class="site-editor-authors-overlay-body">
          <NDialogDescription class="site-editor-authors-help">{{ $ts('pages.postEditor.authorsHelp') }}</NDialogDescription>
          <p class="site-editor-authors-limit">{{ $ts('pages.postEditor.authorsLimit', { count: selectedIds.length, max: MAX_AUTHORS }) }}</p>
          <div v-if="loadingError" class="site-editor-authors-status" role="alert">{{ loadingError }}</div>
          <div v-else class="site-editor-authors-list" role="group" :aria-label="$ts('pages.postEditor.articleAuthors')">
            <button
              v-for="author in authors"
              :key="author.id"
              type="button"
              class="site-editor-author-option"
              :class="{ 'is-selected': selectedIds.includes(author.id) }"
              :aria-pressed="selectedIds.includes(author.id)"
              :disabled="saving || author.id === ownerId || (!selectedIds.includes(author.id) && selectedIds.length >= MAX_AUTHORS)"
              @click="toggleAuthor(author.id)"
            >
              <NuxtImg
                v-if="author.avatar"
                provider="hubblob"
                :src="author.avatar"
                alt=""
                width="40"
                height="40"
                loading="lazy"
                class="site-editor-author-option-avatar"
              />
              <span v-else class="site-editor-author-option-avatar site-editor-author-initial" aria-hidden="true">{{ author.name.slice(0, 1).toUpperCase() }}</span>
              <span class="site-editor-author-copy">
                <span class="site-editor-author-option-name">{{ author.name }}</span>
                <span v-if="author.id === ownerId" class="site-editor-owner-label">{{ $ts('pages.postEditor.articleOwner') }}</span>
              </span>
              <NIcon v-if="selectedIds.includes(author.id)" name="i-ph-check" aria-hidden="true" class="site-editor-author-check" />
            </button>
          </div>
          <span v-if="saving" class="site-editor-authors-status" role="status">{{ $ts('pages.postEditor.savingAuthors') }}</span>
          <div v-else-if="saveError" class="site-editor-authors-error" role="alert">
            <span>{{ saveError }}</span>
            <button type="button" class="site-editor-authors-retry" :disabled="saving" @click="retrySaveAuthors">
              {{ $ts('pages.postEditor.retryAuthors') }}
            </button>
          </div>
        </div>
      </NDialogContent>
    </NDialog>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { PostAuthor } from '~~/shared/types/post'
import { useIsMobile } from '~/composables/useIsMobile'

type AuthorOption = PostAuthor & { postCount?: number }
const MAX_AUTHORS = 10

const props = defineProps<{
  postIdentifier: string
  ownerId: number
  modelValue: PostAuthor[]
}>()

const emit = defineEmits<{
  'update:modelValue': [authors: PostAuthor[]]
}>()

const { $ts, $getLocale } = useI18n()
const isMobile = useIsMobile()
const authorsTrigger = ref<HTMLButtonElement | null>(null)
const dialogOpen = ref(false)
const authors = ref<AuthorOption[]>([])
const selectedIds = ref<number[]>([])
const saving = ref(false)
const saveError = ref('')
const loadingError = ref('')
const failedAuthorIds = ref<number[] | null>(null)
const selectedAuthors = computed(() => (props.modelValue ?? []).filter(author => selectedIds.value.includes(author.id)))
const visibleAuthors = computed(() => selectedAuthors.value.slice(0, 4))
const remainingAuthors = computed(() => Math.max(0, selectedAuthors.value.length - visibleAuthors.value.length))
const authorNames = computed(() => selectedAuthors.value.map(author => author.name).join(', '))

watch(() => props.modelValue, (value) => {
  selectedIds.value = (value ?? []).map(author => author.id)
}, { immediate: true })

watch(dialogOpen, async (isOpen) => {
  await nextTick()
  if (!isOpen) {
    authorsTrigger.value?.focus()
    return
  }

  const focusTarget = document.querySelector<HTMLElement>(
    '.site-editor-authors-overlay-header button, .site-editor-author-option:not(:disabled)',
  )
  focusTarget?.focus()
})

const loadAuthors = async () => {
  try {
    authors.value = await $fetch<AuthorOption[]>('/api/authors')
  } catch (error) {
    loadingError.value = $getLocale() === 'fr'
      ? 'Impossible de charger la liste des auteurs.'
      : 'Could not load the author list.'
    console.error('Unable to load authors for the post editor:', error)
  }
}

const toggleAuthor = async (authorId: number) => {
  if (saving.value || authorId === props.ownerId) return

  const isSelected = selectedIds.value.includes(authorId)
  if (!isSelected && selectedIds.value.length >= MAX_AUTHORS) return

  const nextIds = isSelected
    ? selectedIds.value.filter(id => id !== authorId)
    : [...selectedIds.value, authorId]

  await saveAuthors(nextIds)
}

const retrySaveAuthors = async () => {
  if (saving.value || !failedAuthorIds.value) return
  await saveAuthors(failedAuthorIds.value)
}

const saveAuthors = async (authorIds: number[]) => {
  const attemptedAuthorIds = [...authorIds]
  saving.value = true
  saveError.value = ''
  failedAuthorIds.value = null

  try {
    const response = await $fetch<{ post: { authors: PostAuthor[] } }>(`/api/posts/${encodeURIComponent(props.postIdentifier)}`, {
      method: 'PUT',
      body: { authorIds },
    })
    selectedIds.value = response.post.authors.map(author => author.id)
    emit('update:modelValue', response.post.authors)
  } catch (error) {
    saveError.value = $getLocale() === 'fr' ? 'Échec de l’enregistrement des auteurs.' : 'Could not save authors.'
    failedAuthorIds.value = attemptedAuthorIds
    console.error('Unable to save post authors:', error)
  } finally {
    saving.value = false
  }
}

await loadAuthors()
</script>

<style scoped>
.site-editor-authors-component { display: block; }
.site-editor-authors-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 16px 20px; }
.site-editor-authors-trigger { display: flex; width: 100%; min-width: 0; align-items: center; justify-content: space-between; gap: 20px; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; }
.site-editor-authors-trigger:focus-visible { outline: 2px solid var(--site-color-focus-ring); outline-offset: 5px; border-radius: var(--site-radius-control); }
.site-editor-authors-summary { display: flex; flex: 1 1 auto; min-width: 0; align-items: center; gap: 14px; }
.site-editor-authors-avatars { display: flex; flex: none; align-items: center; padding-left: 4px; }
.site-editor-authors-avatars > :deep(img), .site-editor-author-fallback, .site-editor-author-overflow { width: 36px; height: 36px; margin-left: -4px; border: 2px solid var(--site-color-background); border-radius: var(--site-radius-pill); object-fit: cover; }
.site-editor-author-fallback, .site-editor-author-overflow { display: grid; place-items: center; background: var(--site-color-hover-background); color: var(--site-color-heading); font-size: 12px; font-weight: 600; }
.site-editor-author-overflow { font-size: 11px; }
.site-editor-author-copy { display: grid; flex: 1 1 auto; min-width: 0; gap: 3px; }
.site-editor-byline-name { color: var(--site-color-heading); font-size: 14px; font-weight: 600; }
.site-editor-autosave-status, .site-editor-authors-names { color: var(--site-color-muted); font-size: 12px; line-height: 1.45; overflow-wrap: anywhere; white-space: normal; }
.site-editor-authors-edit { display: inline-flex; flex: none; align-items: center; gap: 7px; color: var(--site-color-heading); font-size: 13px; font-weight: 600; }
.site-editor-end-meta { display: flex; flex-wrap: wrap; min-width: 0; align-items: center; justify-content: flex-end; gap: 8px; padding-top: 12px; border-top: 1px solid var(--site-color-card-border); color: var(--site-color-muted); font-size: 13px; font-weight: 550; }
.site-editor-authors-overlay-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; }
.site-editor-authors-title { margin: 0; color: var(--site-color-heading); font-size: 18px; font-weight: 600; }
.site-editor-authors-overlay-body { display: grid; gap: 12px; padding: 8px 0 4px; }
.site-editor-authors-help, .site-editor-authors-limit { margin: 0; color: var(--site-color-muted); font-size: 13px; line-height: 1.55; }
.site-editor-authors-limit { font-size: 12px; }
.site-editor-authors-list { display: grid; max-height: min(52vh, 440px); gap: 4px; overflow-y: auto; overscroll-behavior: contain; padding: 2px; }
.site-editor-author-option { display: grid; grid-template-columns: 40px minmax(0, 1fr) 20px; min-width: 0; min-height: 64px; align-items: center; column-gap: 12px; padding: 8px 10px; border: 1px solid transparent; border-radius: var(--site-radius-control); background: transparent; color: var(--site-color-text); cursor: pointer; font: inherit; text-align: left; transition: background-color 160ms ease, border-color 160ms ease; }
.site-editor-author-option:hover:not(:disabled), .site-editor-author-option.is-selected { border-color: var(--site-color-card-border); background: var(--site-color-hover-background); }
.site-editor-author-option:focus-visible { outline: 2px solid var(--site-color-focus-ring); outline-offset: 2px; }
.site-editor-author-option:disabled { cursor: default; }
.site-editor-author-option:disabled:not(.is-selected) { opacity: .55; }
.site-editor-author-option-avatar { width: 40px; height: 40px; flex: none; border-radius: var(--site-radius-pill); object-fit: cover; }
.site-editor-author-initial { display: grid; place-items: center; background: var(--site-color-hover-background); color: var(--site-color-muted); font-size: 14px; }
.site-editor-author-copy { display: grid; grid-column: 2; min-width: 0; gap: 2px; }
.site-editor-author-option-name { min-width: 0; overflow-wrap: anywhere; font-size: 14px; font-weight: 550; white-space: normal; }
.site-editor-owner-label { color: var(--site-color-text); font-size: 12px; line-height: 1.4; }
.site-editor-author-check { grid-column: 3; justify-self: center; color: var(--site-color-heading); }
.site-editor-authors-status { color: var(--site-color-muted); font-size: 12px; }
.site-editor-authors-error { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: min(700px, calc(100% - 32px)); box-sizing: border-box; margin: 8px auto 0; padding: 12px 14px; border: 1px solid var(--site-color-danger); border-radius: var(--site-radius-control); color: var(--site-color-danger); font-size: 13px; line-height: 1.45; }
.site-editor-authors-retry { flex: none; padding: 4px 8px; border: 0; border-radius: var(--site-radius-control); background: transparent; color: var(--site-color-heading); cursor: pointer; font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.site-editor-authors-retry:disabled { cursor: default; opacity: .6; }
.site-editor-authors-dialog :deep([data-slot='dialog-content']) { width: min(100% - 32px, 520px); }
@media (max-width: 640px) {
  .site-editor-authors-panel { gap: 12px; padding: 16px; }
  .site-editor-authors-trigger { align-items: flex-start; flex-wrap: wrap; gap: 12px; }
  .site-editor-authors-summary { flex: 1 1 100%; align-items: flex-start; gap: 10px; }
  .site-editor-authors-help, .site-editor-authors-limit { margin-inline: 16px; }
  .site-editor-authors-avatars { margin-top: 2px; }
  .site-editor-authors-avatars > :deep(img), .site-editor-author-fallback, .site-editor-author-overflow { width: 32px; height: 32px; }
  .site-editor-authors-edit { gap: 4px; margin-left: 42px; font-size: 12px; }
  .site-editor-authors-edit :deep(svg) { width: 16px; height: 16px; }
  .site-editor-end-meta { justify-content: flex-start; }
  .site-editor-authors-list { max-height: min(54vh, 480px); }
  .site-editor-authors-error { align-items: flex-start; flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) { .site-editor-author-option { transition: none; } }
</style>
