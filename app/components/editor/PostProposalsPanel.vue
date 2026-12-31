<template>
  <PostProposalsContainer v-model:open="open" :dialog="dialog">
    <div class="post-proposals-heading-row">
      <NButton v-if="dialog && canSubmit && !composing" btn="outline-gray" size="sm" @click="startDraft">
        {{ $ts('pages.postEditor.proposalCompose') }}
      </NButton>
      <button type="button" class="post-proposals-refresh" :disabled="loading" @click="loadProposals()">
        {{ loading ? $ts('pages.postEditor.proposalsLoading') : $ts('pages.postEditor.proposalsRefresh') }}
      </button>
    </div>

    <p v-if="error" class="post-proposals-message is-error" role="alert">{{ error }}</p>
    <p v-else-if="success" class="post-proposals-message" role="status">{{ success }}</p>

    <form v-if="canSubmit && (!dialog || composing)" class="post-proposal-compose" :inert="isCompositionLocked" :aria-disabled="isCompositionLocked" @submit.prevent="submitProposal">
      <h3>{{ $ts('pages.postEditor.proposalCompose') }}</h3>
      <p>{{ $ts('pages.postEditor.proposalComposeHelp') }}</p>
      <p v-if="draftConflict" class="post-proposals-message is-error" role="alert">
        {{ $ts('pages.postEditor.proposalDraftConflict', { revision: draftBaseRevision, currentRevision: baseRevision }) }}
        <button type="button" class="post-proposal-rebase" @click="rebaseDraft">{{ $ts('pages.postEditor.proposalKeepDraft') }}</button>
        <button type="button" class="post-proposal-rebase" @click="resetDraft">{{ $ts('pages.postEditor.proposalResetDraft') }}</button>
      </p>
      <p v-if="!draftConflict && hasDraftChanges" class="post-proposals-message">
        {{ $ts('pages.postEditor.proposalDraftMustBeResolved') }}
        <button type="button" class="post-proposal-rebase" @click="resetDraft">{{ $ts('pages.postEditor.proposalDiscardDraft') }}</button>
      </p>
      <label>
        <span>{{ $ts('pages.postEditor.proposalSummary') }}</span>
        <input v-model="summary" maxlength="500" type="text" :disabled="isCompositionLocked" :placeholder="$ts('pages.postEditor.proposalSummaryPlaceholder')">
      </label>
      <div class="post-proposal-draft-editor">
        <PostContent :content="draftArticle" :editable="!isCompositionLocked" keep-editor-mounted @update:content="draftArticle = $event as Record<string, unknown>" />
      </div>
      <button type="submit" class="post-proposal-approve" :disabled="isCompositionLocked || draftConflict">
        {{ submitting ? $ts('pages.postEditor.proposalSubmitting') : $ts('pages.postEditor.proposalSubmit') }}
      </button>
    </form>

    <p v-if="!loading && !error && !items.length && !composing" class="post-proposals-empty">{{ $ts('pages.postEditor.proposalsEmpty') }}</p>

    <article v-for="proposal in items" :key="proposal.id" class="post-proposal">
      <header class="post-proposal-header">
        <div>
          <strong>{{ proposal.summary || $ts('pages.postEditor.proposalUntitled') }}</strong>
          <p>{{ $ts('pages.postEditor.proposalBy', { name: proposal.submitter_name }) }} · {{ $ts('pages.postEditor.proposalBase', { revision: proposal.base_revision }) }}</p>
          <p v-if="proposal.api_key_name">{{ $ts('pages.postEditor.proposalAgent', { name: proposal.api_key_name, id: proposal.api_key_id ?? '' }) }}</p>
        </div>
        <span class="post-proposal-status" :class="`is-${proposal.status}`">{{ $ts(`pages.postEditor.proposalStatus.${proposal.status}`) }}</span>
      </header>
      <div class="post-proposal-comparison">
        <div>
          <h3>{{ $ts('pages.postEditor.proposalCurrent') }}</h3>
          <PostContent :content="currentArticle" />
        </div>
        <div>
          <h3>{{ $ts('pages.postEditor.proposalSuggested') }}</h3>
          <PostContent :content="parseArticle(proposal.article)" />
        </div>
      </div>
      <div v-if="canDecide && proposal.status === 'pending'" class="post-proposal-actions">
        <button type="button" class="post-proposal-reject" :disabled="Boolean(decidingId)" @click="decide(proposal, 'reject')">{{ $ts('pages.postEditor.proposalReject') }}</button>
        <button type="button" class="post-proposal-approve" :disabled="Boolean(decidingId)" @click="decide(proposal, 'approve')">
          {{ decidingId === proposal.id ? $ts('pages.postEditor.proposalApplying') : $ts('pages.postEditor.proposalApprove') }}
        </button>
      </div>
    </article>
  </PostProposalsContainer>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import PostProposalsContainer from './PostProposalsContainer.vue'
import PostContent from '~/components/PostContent.vue'
import { runProposalDecisionAfterSave } from '~/utils/proposalDecision'
import { reconcileProposalDraftRevision } from '~/utils/proposalDraftRevision'
const { $ts } = useNuxtApp()

type Proposal = {
  id: number
  article: string
  summary: string
  status: string
  base_revision: number
  submitter_name: string
  api_key_id: number | null
  api_key_name: string | null
}

const props = defineProps<{
  dialog: boolean
  identifier: string
  currentArticle: Record<string, unknown>
  baseRevision: number
  canSubmit: boolean
  canDecide: boolean
  beforeDecision?: () => Promise<boolean>
  afterDecision?: () => void
}>()

const open = defineModel<boolean>('open')
const emit = defineEmits<{ 'pending-count': [count: number] }>()
const composing = ref(false)
const items = ref<Proposal[]>([])
const draftArticle = ref<Record<string, unknown>>(cloneArticle(props.currentArticle))
const draftBaseline = ref(cloneArticle(props.currentArticle))
const draftBaseRevision = ref(props.baseRevision)
const draftConflict = ref(false)
const summary = ref('')
const loading = ref(false)
const submitting = ref(false)
const decidingId = ref<number | null>(null)
const isCompositionLocked = computed(() => submitting.value || decidingId.value !== null)
const error = ref('')
const success = ref('')
const hasDraftChanges = computed(() => summary.value.trim().length > 0
  || JSON.stringify(draftArticle.value) !== JSON.stringify(draftBaseline.value))

watch(() => props.baseRevision, (revision) => {
  const next = reconcileProposalDraftRevision(
    draftArticle.value,
    props.currentArticle,
    draftBaseRevision.value,
    revision,
  )
  draftBaseRevision.value = next.baseRevision
  draftConflict.value = next.conflict
})

function startDraft() {
  resetDraft()
  composing.value = true
}

function rebaseDraft() {
  draftBaseRevision.value = props.baseRevision
  draftConflict.value = false
}

function resetDraft() {
  draftArticle.value = cloneArticle(props.currentArticle)
  draftBaseline.value = cloneArticle(props.currentArticle)
  summary.value = ''
  rebaseDraft()
}

function cloneArticle(article: Record<string, unknown>) {
  return JSON.parse(JSON.stringify(article)) as Record<string, unknown>
}

function parseArticle(value: string) {
  try { return JSON.parse(value) }
  catch { return { type: 'doc', content: [] } }
}

async function loadProposals(preserveError = false) {
  loading.value = true
  if (!preserveError) error.value = ''
  try {
    const result = await $fetch<{ items: Proposal[] }>(`/api/posts/${encodeURIComponent(props.identifier)}/proposals`)
    items.value = result.items
    emit('pending-count', result.items.filter(item => item.status === 'pending').length)
  } catch (cause: any) {
    error.value = cause?.data?.message || $ts('pages.postEditor.proposalsLoadFailed')
  } finally {
    loading.value = false
  }
}

async function submitProposal() {
  if (isCompositionLocked.value || draftConflict.value) return

  submitting.value = true
  error.value = ''
  success.value = ''
  try {
    await $fetch(`/api/posts/${encodeURIComponent(props.identifier)}/proposals`, {
      method: 'POST',
      body: { article: draftArticle.value, baseRevision: draftBaseRevision.value, summary: summary.value },
    })
    success.value = $ts('pages.postEditor.proposalSubmitted')
    composing.value = false
    resetDraft()
    await loadProposals()
  } catch (cause: any) {
    error.value = cause?.data?.statusMessage || cause?.data?.message || $ts('pages.postEditor.proposalSubmitFailed')
  } finally {
    submitting.value = false
  }
}

async function decide(proposal: Proposal, action: 'approve' | 'reject') {
  decidingId.value = proposal.id
  error.value = ''
  success.value = ''
  try {
    const proceeded = await runProposalDecisionAfterSave(
      () => props.beforeDecision?.() ?? Promise.resolve(true),
      async () => {
        await $fetch<any>(`/api/posts/${encodeURIComponent(props.identifier)}/proposals/${proposal.id}/${action}`, { method: 'POST' })
        success.value = action === 'approve' ? $ts('pages.postEditor.proposalApproved') : $ts('pages.postEditor.proposalRejected')
        await loadProposals()
        if (action === 'approve') window.location.reload()
      },
      () => action !== 'approve' || !hasDraftChanges.value,
      () => props.afterDecision?.(),
    )
    if (proceeded === 'blocked') {
      error.value = $ts('pages.postEditor.proposalDraftMustBeResolved')
      return
    }
    if (proceeded === 'save-failed') {
      error.value = $ts('pages.postEditor.proposalSaveBeforeDecisionFailed')
      return
    }
  } catch (cause: any) {
    error.value = cause?.data?.statusMessage || cause?.data?.message || $ts('pages.postEditor.proposalDecisionFailed')
    await loadProposals(true)
  } finally {
    decidingId.value = null
  }
}

onMounted(loadProposals)
watch(open, (visible) => {
  if (!visible && !hasDraftChanges.value) composing.value = false
  if (visible && !loading.value && !isCompositionLocked.value) loadProposals()
})
</script>

<style scoped>
.post-proposals-heading-row, .post-proposal-header, .post-proposal-actions { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.post-proposal-header p, .post-proposal-compose p { margin: 6px 0 0; color: var(--site-color-muted); font-size: .9rem; }
.post-proposals-heading-row, .post-proposal-actions { flex-wrap: wrap; align-items: center; }
.post-proposals-refresh { margin-inline-start: auto; }
.post-proposals-refresh, .post-proposal-actions button, .post-proposal-compose button { min-height: 40px; padding: 8px 14px; border: 1px solid var(--site-color-border); border-radius: var(--site-radius-control); background: var(--site-color-background); color: var(--site-color-text); font: inherit; cursor: pointer; }
.post-proposals-refresh:focus-visible, .post-proposal-actions button:focus-visible, .post-proposal-compose button:focus-visible, .post-proposal-compose input:focus-visible, .post-proposal-rebase:focus-visible { outline: 2px solid var(--site-color-accent); outline-offset: 2px; }
.post-proposal { padding-block: 22px; border-bottom: 1px solid var(--site-color-border); }
.post-proposal-header strong { color: var(--site-color-heading); }
.post-proposal-status { flex: 0 0 auto; padding: 4px 9px; border-radius: var(--site-radius-pill); background: var(--site-color-hover-background); font-size: .8rem; }
.post-proposal-status.is-conflict, .post-proposals-message.is-error { color: #b42318; }
.post-proposal-comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-block: 18px; }
.post-proposal-comparison > div { min-width: 0; padding: 14px; border: 1px solid var(--site-color-border); border-radius: var(--site-radius-card); overflow-wrap: anywhere; }
.post-proposal-comparison h3, .post-proposal-compose h3 { margin: 0 0 12px; color: var(--site-color-heading); font-size: 1rem; font-weight: 600; }
.post-proposal-actions { justify-content: flex-end; }
.post-proposal-actions .post-proposal-approve, .post-proposal-compose .post-proposal-approve { border-color: var(--site-color-accent); background: var(--site-color-accent); color: var(--site-color-background); }
.post-proposal-actions .post-proposal-reject { color: #b42318; }
.post-proposal-compose { padding-top: 24px; }
.post-proposal-compose label { display: grid; gap: 7px; margin-block: 18px 12px; font-size: .9rem; }
.post-proposal-compose input { width: 100%; min-height: 42px; padding: 8px 12px; border: 1px solid var(--site-color-border); border-radius: var(--site-radius-control); background: var(--site-color-background); color: var(--site-color-text); font: inherit; }
.post-proposal-draft-editor { min-height: 220px; margin-block: 12px 16px; padding: 16px; border: 1px solid var(--site-color-border); border-radius: var(--site-radius-card); }
.post-proposals-empty, .post-proposals-message { padding-block: 14px; }
.post-proposal-rebase { margin-inline-start: 10px; border: 0; background: none; color: var(--site-color-accent); font: inherit; text-decoration: underline; cursor: pointer; }
button:disabled { cursor: wait; opacity: .6; }
@media (max-width: 700px) { .post-proposal-comparison { grid-template-columns: 1fr; gap: 12px; } }
</style>
