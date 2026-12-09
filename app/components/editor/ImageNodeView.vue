<template>
  <NodeViewWrapper as="figure" :class="['image-figure', displayClass, selected ? 'is-selected' : '']">
    <div class="image-frame" :class="{ 'is-sized': imageStyle, 'is-selected': selected && isEditorEditable && !isFullBleed }" :style="imageStyle">
      <img
        ref="imgEl"
        :class="['editor-image', isEditorEditable ? 'is-editable' : 'is-viewer']"
        :src="node.attrs.src"
        :alt="node.attrs.alt || ''"
        @click="onClick"
        @load="onImageLoad"
        @error="onImageError"
      />
      <template v-if="selected && isEditorEditable && !isFullBleed && naturalWidth">
        <button
          v-for="corner in resizeCorners"
          :key="corner.id"
          class="resize-handle"
          :class="`resize-handle--${corner.id}`"
          type="button"
          :aria-label="`${labels.resizeFrom} ${corner.label}. ${labels.resizeHint}`"
          :aria-keyshortcuts="labels.resizeKeys"
          :title="`${labels.resizeFrom} ${corner.label} — ${labels.resizeHint}`"
          @pointerdown="startResize($event, corner.id)"
          @keydown="resizeWithKeyboard"
          @click.stop
        >
          <span class="resize-handle-marker" aria-hidden="true" />
        </button>
      </template>
    </div>
    <div v-if="selected && isEditorEditable" class="image-size-controls" :class="{ 'is-full-bleed': isFullBleed }">
      <label>
        <span>{{ labels.width }}</span>
        <input
          v-model="widthDraft"
          type="number"
          min="1"
          :max="MAX_IMAGE_DIMENSION"
          inputmode="numeric"
          :aria-label="labels.width"
          :aria-describedby="error ? 'image-size-error' : undefined"
          :aria-invalid="Boolean(error)"
          :readonly="isFullBleed || !hasRatio"
          :disabled="!hasRatio"
          @change="commitDimension('width')"
          @keydown.enter.prevent="commitDimension('width')"
        />
        <span>px</span>
      </label>
      <label>
        <span>{{ labels.height }}</span>
        <input
          v-model="heightDraft"
          type="number"
          min="1"
          :max="MAX_IMAGE_DIMENSION"
          inputmode="numeric"
          :aria-label="labels.height"
          :aria-describedby="error ? 'image-size-error' : undefined"
          :aria-invalid="Boolean(error)"
          :readonly="isFullBleed || !hasRatio"
          :disabled="!hasRatio"
          @change="commitDimension('height')"
          @keydown.enter.prevent="commitDimension('height')"
        />
        <span>px</span>
      </label>
      <span v-if="isFullBleed" class="full-bleed-note">{{ labels.fullBleed }}</span>
      <span v-if="!hasRatio" class="size-status" role="status">{{ imageLoadFailed ? labels.loadFailed : labels.loading }}</span>
      <span v-if="error" id="image-size-error" class="size-error" role="alert">{{ error }}</span>
    </div>
    <figcaption class="image-caption">
      <template v-if="selected && isEditorEditable">
        <input
          v-model="localAlt"
          type="text"
          class="alt-input"
          :placeholder="labels.alt"
          :aria-label="labels.alt"
          @keydown.enter.prevent="commitAlt"
          @blur="commitAlt"
        />
        <span
          v-if="dimensions"
          class="dims"
          :aria-label="`${labels.originalDimensions}: ${dimensions}`"
          :title="`${labels.originalDimensions}: ${dimensions}`"
        >{{ dimensions }}</span>
      </template>
      <template v-else>
        <span v-if="node.attrs.alt">{{ node.attrs.alt }}</span>
      </template>
    </figcaption>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import { onMounted, ref, watch, computed } from 'vue'
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { editorIsEditable } from './editorUtils'

const props = defineProps(nodeViewProps)
const MAX_IMAGE_DIMENSION = 10000
const localAlt = ref(props.node.attrs.alt || '')
const widthDraft = ref('')
const heightDraft = ref('')
const imgEl = ref<HTMLImageElement | null>(null)
const naturalWidth = ref(0)
const naturalHeight = ref(0)
const dimensions = ref('')
const error = ref('')
const imageLoadFailed = ref(false)
const { $getLocale } = useI18n()
const isFullBleed = computed(() => props.node.attrs.display === 'full-bleed')
const hasRatio = computed(() => naturalWidth.value > 0 && naturalHeight.value > 0)
const displayClass = computed(() => `image-figure--${props.node.attrs.display || 'center'}`)
const isEditorEditable = computed(() => editorIsEditable(props.editor))
const labels = computed(() => $getLocale() === 'fr'
  ? { width: 'Largeur', height: 'Hauteur', resizeFrom: 'Redimensionner l’image depuis le coin', resizeHint: 'utilisez les flèches pour ajuster la taille', resizeKeys: 'ArrowUp ArrowDown ArrowLeft ArrowRight', corners: ['supérieur gauche', 'supérieur droit', 'inférieur gauche', 'inférieur droit'], alt: 'Texte alternatif ou légende', originalDimensions: 'Dimensions originales', fullBleed: 'Taille utilisée en mode centré', loading: 'Chargement des dimensions originales…', loadFailed: 'Image indisponible : le redimensionnement est désactivé.', widthReduced: 'Largeur réduite pour respecter la limite de 10 000 px.', sizeReset: 'Ratio trop élevé : taille personnalisée réinitialisée.' }
  : { width: 'Width', height: 'Height', resizeFrom: 'Resize image from the', resizeHint: 'use the arrow keys to adjust its size', resizeKeys: 'ArrowUp ArrowDown ArrowLeft ArrowRight', corners: ['top left', 'top right', 'bottom left', 'bottom right'], alt: 'Alt text or caption', originalDimensions: 'Original dimensions', fullBleed: 'Size used in centered mode', loading: 'Loading original dimensions…', loadFailed: 'Image unavailable: resizing is disabled.', widthReduced: 'Width reduced to stay within the 10,000 px limit.', sizeReset: 'Aspect ratio is too large; custom size was reset.' })
const resizeCorners = computed(() => [
  { id: 'top-left', label: labels.value.corners[0] },
  { id: 'top-right', label: labels.value.corners[1] },
  { id: 'bottom-left', label: labels.value.corners[2] },
  { id: 'bottom-right', label: labels.value.corners[3] },
] as const)

const imageStyle = computed(() => {
  if (isFullBleed.value || !props.node.attrs.width || !props.node.attrs.height) return undefined
  return {
    width: `${props.node.attrs.width}px`,
    aspectRatio: `${props.node.attrs.width} / ${props.node.attrs.height}`,
  }
})

function currentSize() {
  return {
    width: Number(props.node.attrs.width) || naturalWidth.value,
    height: Number(props.node.attrs.height) || naturalHeight.value,
  }
}

function syncDrafts() {
  const size = currentSize()
  widthDraft.value = size.width ? String(size.width) : ''
  heightDraft.value = size.height ? String(size.height) : ''
}

function recordNaturalSize() {
  if (!imgEl.value?.naturalWidth || !imgEl.value?.naturalHeight) return
  naturalWidth.value = imgEl.value.naturalWidth
  naturalHeight.value = imgEl.value.naturalHeight
  imageLoadFailed.value = false
  dimensions.value = `${naturalWidth.value}×${naturalHeight.value}`
  if (props.node.attrs.width) {
    const ratio = naturalHeight.value / naturalWidth.value
    let width = Number(props.node.attrs.width)
    if (ratio > MAX_IMAGE_DIMENSION || ratio < 1 / MAX_IMAGE_DIMENSION) {
      props.updateAttributes({ width: null, height: null })
      error.value = labels.value.sizeReset
    } else {
      const requestedHeight = Math.round(width * ratio)
      if (requestedHeight > MAX_IMAGE_DIMENSION) {
        width = Math.max(1, Math.floor(MAX_IMAGE_DIMENSION / ratio))
        error.value = labels.value.widthReduced
      } else if (requestedHeight < 1) {
        width = Math.ceil(1 / ratio)
        error.value = labels.value.widthReduced
      } else {
        error.value = ''
      }
      const height = Math.round(width * ratio)
      if (height >= 1 && height <= MAX_IMAGE_DIMENSION) {
        if (width !== Number(props.node.attrs.width) || height !== Number(props.node.attrs.height)) props.updateAttributes({ width, height })
      } else {
        props.updateAttributes({ width: null, height: null })
        error.value = labels.value.sizeReset
      }
    }
  }
  syncDrafts()
}

function onImageLoad() {
  recordNaturalSize()
}

function onImageError() {
  naturalWidth.value = 0
  naturalHeight.value = 0
  imageLoadFailed.value = true
  error.value = labels.value.loadFailed
}

function selectNode() {
  if (!isEditorEditable.value) return
  const pos = props.getPos?.()
  if (typeof pos === 'number') props.editor.commands.setNodeSelection(pos)
}

function onClick() {
  if (isEditorEditable.value) selectNode()
}

function commitAlt() {
  props.updateAttributes({ alt: localAlt.value })
}

function commitDimension(dimension: 'width' | 'height') {
  if (isFullBleed.value || !hasRatio.value) return
  const entered = Number(dimension === 'width' ? widthDraft.value : heightDraft.value)
  if (!Number.isInteger(entered) || entered < 1 || entered > MAX_IMAGE_DIMENSION) {
    error.value = $getLocale() === 'fr' ? `Saisissez une valeur entière entre 1 et ${MAX_IMAGE_DIMENSION} px.` : `Enter a whole number between 1 and ${MAX_IMAGE_DIMENSION} px.`
    syncDrafts()
    return
  }
  const naturalRatio = naturalHeight.value / naturalWidth.value
  const width = dimension === 'width' ? entered : Math.round(entered / naturalRatio)
  const height = Math.round(width * naturalRatio)
  if (width < 1 || height < 1 || width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    error.value = $getLocale() === 'fr' ? `Chaque dimension doit être inférieure ou égale à ${MAX_IMAGE_DIMENSION} px.` : `Each dimension must be ${MAX_IMAGE_DIMENSION} px or less.`
    syncDrafts()
    return
  }
  error.value = ''
  props.updateAttributes({ width, height })
  widthDraft.value = String(width)
  heightDraft.value = String(height)
}

type ResizeCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
let resizeStart: { x: number; y: number; width: number; scale: number; ratio: number; corner: ResizeCorner; attrs: Record<string, unknown> } | null = null
let resizePreview = { width: 0, height: 0 }
let didResize = false

function startResize(event: PointerEvent, corner: ResizeCorner) {
  event.preventDefault()
  event.stopPropagation()
  if (!imgEl.value || !naturalWidth.value || !naturalHeight.value) return
  const rect = imgEl.value.getBoundingClientRect()
  const width = currentSize().width
  resizeStart = {
    x: event.clientX,
    y: event.clientY,
    width,
    scale: width / (rect.width || width),
    ratio: naturalHeight.value / naturalWidth.value,
    corner,
    attrs: { ...props.node.attrs },
  }
  resizePreview = { width: resizeStart.width, height: Math.round(resizeStart.width * resizeStart.ratio) }
  didResize = false
  window.addEventListener('pointermove', onResizeMove)
  window.addEventListener('pointerup', endResize, { once: true })
  window.addEventListener('pointercancel', cancelResize, { once: true })
}

function onResizeMove(event: PointerEvent) {
  if (!resizeStart) return
  const horizontalDirection = resizeStart.corner.endsWith('left') ? -1 : 1
  const verticalDirection = resizeStart.corner.startsWith('top') ? -1 : 1
  const deltaX = (event.clientX - resizeStart.x) * horizontalDirection
  const deltaY = (event.clientY - resizeStart.y) * verticalDirection / resizeStart.ratio
  const width = Math.max(1, Math.min(MAX_IMAGE_DIMENSION, Math.round(resizeStart.width + (Math.abs(deltaX) >= Math.abs(deltaY) ? deltaX : deltaY) * resizeStart.scale)))
  const height = Math.round(width * resizeStart.ratio)
  if (height < 1 || height > MAX_IMAGE_DIMENSION) return
  didResize = true
  resizePreview = { width, height }
  const pos = props.getPos?.()
  if (typeof pos !== 'number') return
  const node = props.editor.state.doc.nodeAt(pos)
  if (!node) return
  const tr = props.editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, width, height }).setMeta('addToHistory', false)
  props.editor.view.dispatch(tr)
}

function resizeWithKeyboard(event: KeyboardEvent) {
  const widthDirection = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1
    : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (!widthDirection || isFullBleed.value || !hasRatio.value) return
  event.preventDefault()
  event.stopPropagation()
  const { width } = currentSize()
  const nextWidth = Math.max(1, Math.min(MAX_IMAGE_DIMENSION, width + widthDirection * (event.shiftKey ? 1 : 10)))
  const nextHeight = Math.round(nextWidth * naturalHeight.value / naturalWidth.value)
  if (nextHeight < 1 || nextHeight > MAX_IMAGE_DIMENSION) return
  props.updateAttributes({ width: nextWidth, height: nextHeight })
  widthDraft.value = String(nextWidth)
  heightDraft.value = String(nextHeight)
  error.value = ''
}

function restoreResizeStart() {
  if (!resizeStart) return
  const pos = props.getPos?.()
  const node = typeof pos === 'number' ? props.editor.state.doc.nodeAt(pos) : null
  if (node && typeof pos === 'number') {
    props.editor.view.dispatch(props.editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, width: resizeStart.attrs.width ?? null, height: resizeStart.attrs.height ?? null }).setMeta('addToHistory', false))
  }
}

function removeResizeListeners() {
  window.removeEventListener('pointermove', onResizeMove)
  window.removeEventListener('pointerup', endResize)
  window.removeEventListener('pointercancel', cancelResize)
}

function endResize() {
  removeResizeListeners()
  if (resizeStart && didResize) {
    restoreResizeStart()
    props.updateAttributes(resizePreview)
  }
  resizeStart = null
  didResize = false
  syncDrafts()
}

function cancelResize() {
  removeResizeListeners()
  if (resizeStart && didResize) restoreResizeStart()
  resizeStart = null
  didResize = false
  syncDrafts()
}

onMounted(() => {
  if (imgEl.value?.complete) {
    if (imgEl.value.naturalWidth) recordNaturalSize()
    else onImageError()
  }
  syncDrafts()
})

watch(() => props.node.attrs.alt, (value) => { localAlt.value = value || '' })
watch(() => [props.node.attrs.width, props.node.attrs.height, props.node.attrs.display], syncDrafts)
watch(() => props.node.attrs.src, () => { naturalWidth.value = 0; naturalHeight.value = 0; dimensions.value = ''; imageLoadFailed.value = false; error.value = '' })
</script>

<style scoped>
@layer components {
.image-figure { position: relative; margin: 2rem 0; text-align: center; }
.image-frame { position: relative; display: inline-block; max-width: 100%; vertical-align: top; }
.image-frame.is-selected { outline: 2px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 4px #202124; }
.editor-image { display: block; width: 100%; max-width: 100%; height: auto; border-radius: var(--site-radius-inline-media); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1); cursor: default; }
.image-frame.is-sized .editor-image { height: 100%; object-fit: fill; }
.editor-image.is-editable { cursor: pointer; }
.image-figure--full-bleed .image-frame, .image-figure--full-bleed .editor-image { width: 100%; max-width: none; }
.image-figure--full-bleed .editor-image { margin: 0; border-radius: 4px; }
.resize-handle { position: absolute; z-index: 2; display: grid; width: 44px; height: 44px; place-items: center; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: nwse-resize; touch-action: none; }
.resize-handle--top-left { top: -22px; left: -22px; cursor: nwse-resize; }
.resize-handle--top-right { top: -22px; right: -22px; cursor: nesw-resize; }
.resize-handle--bottom-left { bottom: -22px; left: -22px; cursor: nesw-resize; }
.resize-handle--bottom-right { right: -22px; bottom: -22px; cursor: nwse-resize; }
.resize-handle-marker { width: 14px; height: 14px; border: 2px solid #202124; border-radius: 3px; background: #fff; box-shadow: 0 0 0 1px #fff; pointer-events: none; }
.resize-handle:hover .resize-handle-marker { transform: scale(1.12); }
.resize-handle:focus-visible, .image-size-controls input:focus-visible, .alt-input:focus-visible { outline: 3px solid var(--site-color-focus-ring, #8b5cf6); outline-offset: 2px; }
.image-size-controls { position: absolute; top: 8px; left: 50%; z-index: 3; display: flex; flex-wrap: wrap; align-items: end; justify-content: center; gap: 8px; max-width: calc(100% - 16px); padding: 8px; border: 1px solid var(--site-color-border, #d1d5db); border-radius: var(--site-radius-control, 12px); background: var(--site-color-surface, #fff); color: var(--site-color-text, #29292b); box-shadow: 0 2px 8px rgb(0 0 0 / 12%); transform: translateX(-50%); }
.image-size-controls label { display: grid; grid-template-columns: auto minmax(64px, 80px) auto; align-items: center; gap: 6px; font-size: .875rem; font-style: normal; }
.image-size-controls input { width: 100%; min-width: 0; min-height: 36px; padding: 6px 8px; border: 1px solid color-mix(in srgb, var(--site-color-text, #29292b) 55%, var(--site-color-border, #d1d5db)); border-radius: var(--site-radius-icon, 8px); background: var(--site-color-hover-background, #f2f2f2); color: var(--site-color-text, #29292b); font: inherit; }
.dark .image-size-controls { border-color: var(--site-color-border); background: var(--site-color-surface); color: var(--site-color-text); }
.image-size-controls input[readonly] { opacity: .8; }
.image-size-controls input:disabled { cursor: not-allowed; opacity: .7; }
.full-bleed-note, .size-error, .size-status { flex-basis: 100%; font-size: 12px; font-style: normal; }
.size-error { color: var(--site-color-danger, #b42318); }
.image-caption { display: flex; align-items: center; justify-content: center; gap: .5rem; margin-top: .5rem; color: var(--site-color-text, #374151); font-size: .75rem; }
.alt-input { width: min(100%, 280px); min-width: 0; max-width: 100%; padding: .5rem .75rem; border: 1px solid color-mix(in srgb, var(--site-color-text, #29292b) 55%, var(--site-color-border, #d1d5db)); border-radius: var(--site-radius-control, 12px); background: var(--site-color-hover-background, #f2f2f2); color: var(--site-color-text, #29292b); font-size: .875rem; font-style: normal; }
.alt-input::placeholder { color: var(--site-color-muted, #6b7280); opacity: 1; }
.dims { position: absolute; top: 12px; right: 12px; opacity: .8; font-size: 1.2rem; font-weight: 600; background: rgba(0, 0, 0, .6); color: white; border-radius: 8px; padding: 2px 6px; }
.dark .dims { color: black; background: yellow; }
.dark .dims::selection { color: black; background: yellow; }
@media (max-width: 480px) {
  .image-figure.is-selected .image-size-controls { position: relative; top: auto; left: auto; display: grid; grid-template-columns: minmax(0, 1fr); align-items: stretch; justify-content: stretch; width: min(100%, 360px); max-width: calc(100% - 16px); margin: 8px auto 0; transform: none; }
  .image-figure.is-selected .image-size-controls label { grid-template-columns: minmax(72px, 1fr) minmax(80px, 120px) auto; gap: 8px; font-size: .875rem; }
  .image-figure.is-selected .full-bleed-note, .image-figure.is-selected .size-error, .image-figure.is-selected .size-status { grid-column: 1 / -1; }
}
}

.dark .image-figure.is-selected { --image-size-control-background: var(--site-color-hover-background); --image-size-control-text: var(--site-color-text); --image-size-control-border: color-mix(in srgb, var(--site-color-text) 55%, var(--site-color-border)); }
.dark .image-figure.is-selected .image-size-controls input,
.dark .image-figure.is-selected .alt-input { border-color: var(--image-size-control-border); background: var(--image-size-control-background); color: var(--image-size-control-text); color-scheme: dark; }
.image-figure.is-selected .resize-handle:focus-visible,
.image-figure.is-selected .image-size-controls input:focus-visible,
.image-figure.is-selected .alt-input:focus-visible { outline: 3px solid var(--site-color-focus-ring); outline-offset: 2px; }
</style>

<style>
@layer components {
.ProseMirror figure.image-figure { margin: 2.5rem 0; text-align: center; }
.ProseMirror figure.image-figure .image-frame { max-width: 100%; }
.ProseMirror figure.image-figure figcaption.image-caption { font-size: .7rem; line-height: 1.1; color: var(--un-muted-color, #6b7280); margin-top: .5rem; font-style: italic; }
.dark .ProseMirror figure.image-figure figcaption.image-caption { color: var(--un-muted-color, #9ca3af); }
}
</style>
