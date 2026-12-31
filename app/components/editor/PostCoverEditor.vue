<template>
  <div v-if="previewSrc || post.image?.src" class="site-preview-cover site-editor-cover group" :style="styles?.container">
    <div
      ref="surface"
      class="post-cover site-preview-cover-trigger"
      :class="{ cropping: draft, movable: draft && canMove }"
      :style="styles?.frame"
      :tabindex="draft ? 0 : undefined"
      :role="draft ? 'group' : undefined"
      :aria-label="draft && canMove ? $ts('pages.postEditor.crop.help') : undefined"
      @pointerdown="startDrag"
      @pointermove="onDrag"
      @lostpointercapture="endDrag"
      @keydown="onKeydown"
    >
      <PostImage
        :src="displaySrc"
        @load="checkOverflow"
        :style="styles?.image"
        :draggable="draft ? false : undefined"
        :alt="post.image?.alt || post.name"
        :ext="displayExt"
        :loop="loop"
        :controls="isVideoCover"
        class="site-preview-cover-image"
      />
    </div>

    <div v-if="uploadingCover" class="site-editor-cover-progress">
      <div class="h-full bg-[var(--site-color-accent)] transition-all duration-300" :style="{ width: `${uploadProgress}%` }" />
    </div>

    <div v-if="draft && canMove" class="crop-help" aria-hidden="true">
      <NIcon name="i-lucide-move" />
      {{ $ts('pages.postEditor.crop.help') }}
    </div>
    <div v-if="!draft" class="site-editor-cover-actions">
      <NButton v-if="!isVideoCover && !previewSrc" btn="solid-white" size="xs" leading="i-ph-crop" @click="begin(post.image.layout)">
        {{ $ts('pages.postEditor.crop.edit') }}
      </NButton>
      <NButton @click="triggerFileInput" btn="solid-white" size="xs" :disabled="uploadingCover" leading="i-ph-image">
        <span v-if="!uploadingCover">{{ $ts('pages.postEditor.replace') }}</span>
        <span v-else>{{ uploadProgress }}%</span>
      </NButton>
      <NButton v-if="post.image?.src" @click="$emit('delete-request')" btn="solid-white" size="xs" leading="i-ph-trash" class="text-red-500" :disabled="uploadingCover">
        {{ $ts('pages.postEditor.delete') }}
      </NButton>
      <NButton v-else-if="previewSrc && !uploadingCover" @click="clearPreview" btn="solid-white" size="xs" leading="i-ph-x">
        {{ $ts('pages.postEditor.cancel') }}
      </NButton>
    </div>

    <div v-if="isVideoCover" class="site-editor-cover-loop">
      <NCheckbox :model-value="loop" :disabled="loopSaving || uploadingCover" @update:model-value="saveLoop">
        {{ $ts('pages.postEditor.loopVideo') }}
      </NCheckbox>
    </div>
  </div>

  <div v-else-if="profile.features.recipes" class="text-center my-6">
    <button type="button" class="site-outline-action" :disabled="uploadingCover" @click="triggerFileInput">
      {{ uploadingCover ? 'Envoi en cours…' : '+ Ajouter une photo de couverture' }}
    </button>
  </div>
  <PostCoverCropControls v-if="draft" v-model="draft" :saving="saving" @save="saveLayout" @cancel="cancel" />

  <input
    ref="fileInput"
    type="file"
    accept="image/jpeg,image/png,image/apng,image/gif,image/bmp,image/tiff,image/webp,image/avif,video/mp4,video/webm"
    class="hidden"
    :disabled="uploadingCover"
    @change="onFileChange"
  />

</template>

<script setup lang="ts">
import profile from '#site-profile'
import { computed, ref, watch } from 'vue'
import type { Post } from '~~/shared/types/post'
import PostCoverCropControls from './PostCoverCropControls.vue'
import { coverStyles } from '~/utils/coverLayout'
import { usePostImages } from '~/composables/usePostImages'

const props = defineProps<{ post: Post; identifier: string | number }>()
const emit = defineEmits<{
  'delete-request': []
  feedback: [kind: 'success' | 'error', message: string]
  uploading: [value: boolean]
}>()

const { $ts } = useI18n()
const { fileInput, uploadingCover, uploadProgress, previewSrc, previewExt, clearPreview, triggerFileInput, handleFileChange } = usePostImages(
  () => props.identifier,
  () => props.post,
)
const { updateCoverLoop, updateCoverLayout } = usePostsApi()
const loop = ref(props.post.image?.loop !== false)
const loopSaving = ref(false)
const displaySrc = computed(() => previewSrc.value || props.post.image?.src || '')
const displayExt = computed(() => previewExt.value || props.post.image?.ext || '')
const isVideoCover = computed(() => ['mp4', 'webm'].includes(displayExt.value.toLowerCase()))
const {
  draft, saving, surface, canMove,
  begin, cancel, checkOverflow,
  startDrag, onDrag, endDrag, onKeydown,
} = useCoverCrop()
const styles = computed(() => {
  if (isVideoCover.value) return
  return coverStyles(draft.value ?? props.post.image?.layout)
})

watch(displaySrc, () => {
  draft.value = null
  endDrag()
})

async function saveLayout() {
  if (!draft.value || saving.value) return
  const src = displaySrc.value
  saving.value = true
  try {
    const result = await updateCoverLayout(props.identifier, src, draft.value)
    if (displaySrc.value !== src) return
    props.post.image.layout = result.layout
    draft.value = null
    emit('feedback', 'success', $ts('pages.postEditor.crop.saved'))
  } catch {
    emit('feedback', 'error', $ts('pages.postEditor.crop.failed'))
  } finally {
    saving.value = false
  }
}

watch(() => props.post.image?.loop, (value) => {
  loop.value = value !== false
})

watch(uploadingCover, value => emit('uploading', value))

function onFileChange(event: Event) {
  void handleFileChange(event).then(() => {
    if (props.post.image?.src) emit('feedback', 'success', $ts('pages.postEditor.coverUploaded'))
  }).catch((error: unknown) => {
    emit('feedback', 'error', error instanceof Error ? error.message : $ts('pages.postEditor.coverUploadFailed'))
  })
}

async function saveLoop(value: boolean | 'indeterminate') {
  if (typeof value !== 'boolean' || value === loop.value) return

  const previous = loop.value
  loop.value = value
  loopSaving.value = true
  try {
    const result = await updateCoverLoop(props.identifier, value)
    props.post.image.loop = result.loop
  } catch (error) {
    loop.value = previous
    emit('feedback', 'error', $ts('pages.postEditor.coverLoopFailed'))
  } finally {
    loopSaving.value = false
  }
}

defineExpose({ triggerFileInput })
</script>

<style scoped>
.site-editor-cover .post-cover.cropping {
  scroll-margin-bottom: 90px;
}
.site-editor-cover .post-cover.movable {
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.site-editor-cover .post-cover.movable:active { cursor: grabbing; }
.crop-help {
  position: absolute;
  inset: auto 0 12px;
  margin: auto;
  width: fit-content;
  max-width: 90%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 20px;
  background: rgb(0 0 0 / 65%);
  color: white;
  font-size: 13px;
  pointer-events: none;
}
.site-editor-cover-actions {
  max-width: calc(100% - 24px);
  flex-wrap: wrap;
  justify-content: flex-end;
}
</style>
