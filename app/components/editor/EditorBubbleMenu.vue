<template>
  <BubbleMenu
    v-if="editor"
    :editor="editor"
    :plugin-key="bubbleMenuPluginKey"
    :options="bubbleMenuOptions"
    :should-show="shouldShowMenu"
    class="bubble-menu"
    :inert="!props.editable"
    :class="{ 'is-link-editing': linkVisible }"
    @transitionend="onBubbleMenuTransitionEnd"
    @pointerdown="onBubbleMenuPointerDown"
  >
    <!-- Image specific actions -->
    <template v-if="imageSelected">
      <div class="flex items-center gap-2">
        <NTooltip :content="imageDisplayLabel">
          <button type="button" @click="toggleImageDisplay" :aria-label="imageDisplayLabel">
            <span :class="currentImageDisplay === 'full-bleed' ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'" />
          </button>
        </NTooltip>
        <NTooltip content="Download image">
          <button type="button" @click="downloadSelectedImage" aria-label="Download image">
            <span class="i-lucide-download" />
          </button>
        </NTooltip>
        <NTooltip content="Replace image">
          <button type="button" @click="triggerReplace" aria-label="Replace image">
            <span class="i-lucide-refresh-ccw" />
          </button>
        </NTooltip>
        <NTooltip :content="copied ? 'Image copied' : 'Copy image URL'">
          <button type="button" @click="copyImageUrl" :aria-label="copied ? 'Image copied' : 'Copy image URL'">
            <span :class="copied ? 'i-lucide-clipboard-check text-green-500' : 'i-lucide-clipboard'" />
          </button>
        </NTooltip>
        <NTooltip content="Delete image">
          <button type="button" @click="deleteSelectedImage" aria-label="Delete image">
            <span class="i-lucide-trash" />
          </button>
        </NTooltip>
        <input ref="fileInput" type="file" accept="image/*" class="hidden" @change="onFilePicked" />
      </div>
    </template>
    <template v-else-if="gallerySelected">
      <div class="flex items-center gap-2">
        <NTooltip :content="galleryDisplayLabel">
          <button type="button" @click="toggleGalleryDisplay" :aria-label="galleryDisplayLabel">
            <span :class="currentGalleryDisplay === 'full-bleed' ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'" />
          </button>
        </NTooltip>
      </div>
    </template>
    <!-- Audio specific actions -->
    <template v-else-if="audioSelected">
      <div class="flex items-center gap-2">
        <NTooltip content="Replace audio">
          <button type="button" @click="triggerReplaceAudio" aria-label="Replace audio">
            <span class="i-lucide-upload" />
          </button>
        </NTooltip>
        <NTooltip content="Delete audio">
          <button type="button" @click="deleteSelectedAudio" aria-label="Delete audio">
            <span class="i-lucide-trash" />
          </button>
        </NTooltip>
        <input ref="audioFileInput" type="file" accept="audio/*" class="hidden" @change="onAudioFilePicked" />
      </div>
    </template>

    <!-- Horizontal card actions (formatting + alignment) -->
    <template v-else-if="horizontalCardSelected">
      <div class="flex items-center gap-2">
        <!-- Formatting -->
        <NTooltip content="Title (H3)">
          <button type="button" @click.prevent="toggleCardHeading" :class="{ 'is-active': isHeadingActive }" aria-label="Title (H3)">H</button>
        </NTooltip>
        <NTooltip content="Bold">
          <button type="button" @click.prevent="toggleCardBold" :class="{ 'is-active': isBoldActive }" aria-label="Bold"><strong>B</strong></button>
        </NTooltip>
        <NTooltip content="Italic">
          <button type="button" @click.prevent="toggleCardItalic" :class="{ 'is-active': isItalicActive }" aria-label="Italic"><em>I</em></button>
        </NTooltip>
        <NTooltip content="Strikethrough">
          <button type="button" @click.prevent="toggleCardStrike" :class="{ 'is-active': isStrikeActive }" aria-label="Strikethrough"><s>S</s></button>
        </NTooltip>

        <div class="divider" />

        <!-- Alignment -->
        <NTooltip content="Image left">
          <button
            type="button"
            @click="setHorizontalCardImagePosition('left')"
            :class="{ 'is-active': currentHorizontalCardPosition === 'left' }"
            aria-label="Image left"
          >
            <span class="i-lucide-align-left" />
          </button>
        </NTooltip>
        <NTooltip content="Image right">
          <button
            type="button"
            @click="setHorizontalCardImagePosition('right')"
            :class="{ 'is-active': currentHorizontalCardPosition === 'right' }"
            aria-label="Image right"
          >
            <span class="i-lucide-align-right" />
          </button>
        </NTooltip>
        <NTooltip content="Delete card">
          <button type="button" @click="deleteSelectedHorizontalCard" aria-label="Delete card">
            <span class="i-lucide-trash" />
          </button>
        </NTooltip>
      </div>
    </template>

    <!-- Table appearance actions -->
    <template v-else-if="tableSelected">
      <TableAppearanceMenu :editor="editor" v-model:open="tableAppearanceMenuOpen" />
    </template>

    <!-- Separator node actions -->
    <template v-else-if="separatorSelected">
      <div class="flex items-center gap-2">
        <NTooltip :content="currentSeparatorDashed ? 'Dashed' : 'Solid'">
          <button type="button" @click="toggleSeparatorDashed" :class="{ 'is-active': currentSeparatorDashed }" :aria-label="currentSeparatorDashed ? 'Dashed' : 'Solid'">
            <span class="i-lucide-scissors-line-dashed" />
          </button>
        </NTooltip>
        <NTooltip content="Delete separator">
          <button type="button" @click="deleteSelectedSeparator" aria-label="Delete separator">
            <span class="i-lucide-trash" />
          </button>
        </NTooltip>
      </div>
    </template>

    <!-- Code block language selector -->
    <template v-else-if="codeBlockSelected">
      <div class="flex items-center gap-2">
        <span class="text-sm font-medium px-2">Language:</span>
        <NDropdownMenu 
          modal
          :items="languageDropdownItems"
          :_dropdown-menu-content="blockDropDownMenuContent"
        >
          <NButton
            btn="~"
            class="flex items-center gap-1 px-2 py-1 hover:bg-muted rounded text-sm font-medium min-w-[120px]"
          >
            <span class="flex-1 text-left">{{ currentLanguageLabel }}</span>
            <span class="i-lucide-chevron-down text-xs opacity-50" />
          </NButton>
        </NDropdownMenu>
      </div>
    </template>
    <!-- Formatting actions (default) -->
    <template v-else>
      <div class="bubble-menu__toolbar" :class="{ 'is-link-editing': linkVisible }">
        <NDropdownMenu
          modal
          :items="blockDropdownItems"
          class="menu-block-type"
          :_dropdown-menu-content="blockDropDownMenuContent"
        >
          <NButton
            btn="~"
            class="flex items-center gap-1 px-2 py-1 hover:bg-muted rounded text-sm font-medium min-w-[120px]"
            :leading="currentBlockType?.icon"
          >
            <span class="flex-1 text-left">{{ currentBlockType?.label }}</span>
            <span class="i-lucide-chevron-down text-xs opacity-50" />
          </NButton>
        </NDropdownMenu>

      <NDropdownMenu
        v-if="aiEnabled"
        :items="aiDropdownItems"
        :_dropdown-menu-content="blockDropDownMenuContent"
        :_dropdown-menu-item="{
          class: 'px-6 py-2 focus:bg-[var(--site-color-hover-background)] focus:text-[var(--site-color-accent)]',
        }"
      >
        <NButton btn="ghost-gray" size="xs" class="px-4!" :disabled="aiLoading">
          <NIcon :name="aiLoading ? 'i-lucide-loader' : 'i-lucide-sparkles'" :class="{ 'animate-spin': aiLoading }" />
          <span>AI</span>
        </NButton>
      </NDropdownMenu>

      <div class="divider" />

      <NTooltip content="Bold">
        <button @click="editor.chain().focus().toggleBold().run()" :class="{ 'is-active': editor.isActive('bold') }" type="button" aria-label="Bold">
          <span class="i-lucide-bold" />
        </button>
      </NTooltip>
      <NTooltip content="Italic">
        <button @click="editor.chain().focus().toggleItalic().run()" :class="{ 'is-active': editor.isActive('italic') }" type="button" aria-label="Italic">
          <span class="i-lucide-italic" />
        </button>
      </NTooltip>
      <NTooltip content="Strikethrough">
        <button @click="editor.chain().focus().toggleStrike().run()" :class="{ 'is-active': editor.isActive('strike') }" type="button" aria-label="Strikethrough">
          <span class="i-lucide-strikethrough" />
        </button>
      </NTooltip>
      <NTooltip content="Code">
        <button @click="editor.chain().focus().toggleCode().run()" :class="{ 'is-active': editor.isActive('code') }" type="button" aria-label="Code">
          <span class="i-lucide-code" />
        </button>
      </NTooltip>

      <div class="divider" />

      <NTooltip content="Add or edit link">
        <button @click="setLink" :class="{ 'is-active': editor.isActive('link') }" type="button" aria-label="Add or edit link">
          <span class="i-lucide-link" />
        </button>
      </NTooltip>

      <EditorColorPopover :editor="props.editor" v-model:open="colorVisible" />
      <div class="divider" />
      <NTooltip content="Reset editor">
        <button type="button" @click="resetEditor" aria-label="Reset editor" class="text-red-500 hover:text-red-600">
          <span class="i-lucide-eraser" />
        </button>
      </NTooltip>
      </div>

      <Transition name="link-form">
        <div v-if="linkVisible" class="link-popover" role="group" aria-label="Link">
          <NInput
            v-model="linkUrl"
            ref="linkInput"
            input="outline"
            placeholder="Paste link..."
            aria-label="Link URL"
            :style="{ width: `${linkInputWidth}ch` }"
            class="min-w-0 max-w-[calc(100vw-180px)] border-none ring-none shadow-none focus:outline-none focus:ring-0 link-url-input"
            @keydown.enter.stop.prevent="updateLink"
            @keydown.esc.stop.prevent="closeLinkForm"
          />
          <NTooltip content="Apply link">
            <NButton @click="updateLink" icon btn="ghost-gray" size="xs" aria-label="Apply Link" rounded="3">
              <span class="i-lucide-check text-sm" />
            </NButton>
          </NTooltip>
          <NTooltip content="Open link in new tab">
            <NButton
              v-if="openableLinkUrl"
              @click="openLinkInNewTab"
              icon
              btn="ghost-gray"
              size="xs"
              aria-label="Open link in new tab"
              rounded="3"
            >
              <span class="i-lucide-external-link text-sm" />
            </NButton>
          </NTooltip>
          <NTooltip content="Remove link">
            <NButton @click="removeLink" icon btn="ghost-gray" size="xs" aria-label="Remove Link" rounded="3">
              <span class="i-lucide-trash text-sm" />
            </NButton>
          </NTooltip>
          <NTooltip content="Close link field">
            <NButton @click="closeLinkForm" icon btn="ghost-gray" size="xs" aria-label="Close link field" rounded="3">
              <span class="i-lucide-x text-sm" />
            </NButton>
          </NTooltip>
        </div>
      </Transition>
    </template>
  </BubbleMenu>
</template>

<script setup lang="ts">
import { BubbleMenu } from '@tiptap/vue-3/menus'
import { ref, computed, nextTick, watch, onMounted, onBeforeUnmount } from 'vue'
import EditorColorPopover from './EditorColorPopover.vue'
import TableAppearanceMenu from './TableAppearanceMenu.vue'
import type { FocusOutsideEvent, PointerDownOutsideEvent } from '@una-ui/nuxt'
import { PluginKey, type EditorState, type Selection } from '@tiptap/pm/state'
import { useRoute } from '#imports'
import type { BetterSelection } from '~~/shared/types/nodes'
import type { Editor } from '@tiptap/vue-3'
import type { Editor as TiptapEditor } from '@tiptap/core'
import type { AICommand } from '~/composables/useAIWriter'
import { useCodeHighlight } from '~/composables/useCodeHighlight'

interface BlockType {
  label: string
  icon: string
  isActive: () => boolean | undefined
  action: () => void
}

interface Props {
  editor: Editor | null
  blockTypes: BlockType[]
  editable?: boolean
  identifier?: string
  aiEnabled?: boolean
  aiLoading?: boolean
  onAiCommand?: (action: AICommand) => void
  onConfigureModels?: () => void
}
const props = withDefaults(defineProps<Props>(), {
  editable: true,
  aiEnabled: false,
  aiLoading: false,
  onAiCommand: undefined,
  onConfigureModels: undefined,
})
const bubbleMenuPluginKey = new PluginKey('postEditorBubbleMenu')
const tableAppearanceMenuOpen = ref(false)

const currentBlockType = computed(() => props.blockTypes.find(t => t.isActive()) || props.blockTypes[0])

const blockDropdownItems = computed(() => {
  const textGroup = props.blockTypes.slice(0, 4).map(t => ({ label: t.label, leading: t.icon, trailing: t.isActive() ? 'i-ph-check' : undefined, onSelect: () => t.action() }))
  const otherGroup = props.blockTypes.slice(4).map(t => ({ label: t.label, leading: t.icon, trailing: t.isActive() ? 'i-ph-check' : undefined, onSelect: () => t.action() }))
  return [ { label: 'Turn Into', items: textGroup }, { label: 'Format', items: otherGroup } ]
})

const aiDropdownItems = computed(() => [
  { label: 'Fix grammar', leading: 'i-lucide-sparkles', onSelect: () => triggerAi('fix') },
  { label: 'Continue writing', leading: 'i-lucide-pen', onSelect: () => triggerAi('continue') },
  { label: 'Make shorter', leading: 'i-lucide-scissors', onSelect: () => triggerAi('shorten') },
  { label: 'Summarize', leading: 'i-lucide-notebook-text', onSelect: () => triggerAi('summarize') },
  { label: 'Translate', leading: 'i-lucide-languages', onSelect: () => triggerAi({ action: 'translate' }) },
  { label: 'Configure models', leading: 'i-lucide-settings-2', onSelect: () => props.onConfigureModels?.() },
])

/**
 * Prevent the editor from losing focus when clicking inside the bubble menu.
 * Only prevent default if the click is inside the bubble menu but not on interactive elements.
 * @param e - PointerEvent
 */
function onBubbleMenuPointerDown(e: PointerEvent) {
  const target = e.target as HTMLElement
  if (target.closest('.bubble-menu') && !target.closest('button, a, input, textarea, select')) {
    e.preventDefault()
  }
}

const blockDropDownMenuContent = { 
  class: 'py-0 px-0 w-auto bg-white dark:bg-black shadow-lg',
  onInteractOutside: onInteractOutside,
}

function onInteractOutside(e: PointerDownOutsideEvent | FocusOutsideEvent) {
  e.detail.originalEvent.preventDefault()
}

const linkUrl = ref('')
const linkInputWidth = computed(() => Math.min(Math.max(linkUrl.value.length + 2, 18), 44))
const openableLinkUrl = computed(() => {
  const href = linkUrl.value.trim()
  if (!href) return null

  if (/^(?:\/(?!\/)|\.\.?\/|[?#])/.test(href)) return href

  try {
    const url = new URL(href)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
})
const bubbleMenuSize = ref<{ width: number; height: number } | null>(null)
const manualLinkOpen = ref(false)
const linkInput = ref<any | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const audioFileInput = ref<HTMLInputElement | null>(null)
let menuResizeFrame: number | null = null
let clearMenuSizeTimer: ReturnType<typeof setTimeout> | null = null

const { popularLanguages, normalizeLangName } = useCodeHighlight()

// Determine whether the current selection is an image node.
// Use the editor's selection state directly — relying on `isActive('image')` alone
// could be misleading in cases where the editor still reports the mark/node active
// even after the selection has moved. Checking the selection.node ensures we
// only treat an image as selected when the selection is a NodeSelection for an image.
const imageSelected = computed(() => {
  const sel = props.editor?.state.selection as any | undefined
  return !!sel && !!sel.node && sel.node.type?.name === 'image'
})

const gallerySelected = computed(() => {
  const sel = props.editor?.state.selection as any | undefined
  return !!sel && !!sel.node && sel.node.type?.name === 'imageGallery'
})

// Check if an audio node is selected
const audioSelected = computed(() => {
  const sel = props.editor?.state.selection as any | undefined
  return !!sel && !!sel.node && sel.node.type?.name === 'audio'
})

// Check if a separator node is selected
const separatorSelected = computed(() => {
  const sel = props.editor?.state.selection as any | undefined
  return !!sel && !!sel.node && sel.node.type?.name === 'separator'
})

// Check if a horizontal card node is selected
const horizontalCardSelected = computed(() => {
  const sel = props.editor?.state.selection as any | undefined
  return !!sel && !!sel.node && sel.node.type?.name === 'horizontalCard'
})

const tableSelected = computed(() => props.editor?.isActive('table') ?? false)

// Check if a code block is currently active
const codeBlockSelected = computed(() => props.editor?.isActive('codeBlock'))

const currentLanguageLabel = computed(() => {
  if (!props.editor || !codeBlockSelected.value) return 'Plain Text'
  const attrs = props.editor.getAttributes('codeBlock')
  const lang = attrs?.language || ''
  if (!lang) return 'Plain Text'
  const found = popularLanguages.find(l => l.value === lang)
  return found?.label || lang.toUpperCase()
})

const languageDropdownItems = computed(() => [
  {
    label: 'Languages',
    items: [
      { label: 'Plain Text', onSelect: () => setCodeBlockLanguage(null) },
      ...popularLanguages.map(l => ({
        label: l.label,
        trailing: currentLanguageLabel.value === l.label ? 'i-ph-check' : undefined,
        onSelect: () => setCodeBlockLanguage(l.value),
      })),
    ],
  },
])

function setCodeBlockLanguage(language: string | null) {
  if (!props.editor) return
  props.editor.chain().focus().updateAttributes('codeBlock', { language }).run()
}
const copied = ref(false)

const currentImageDisplay = computed(() => props.editor?.getAttributes('image')?.display || 'center')
const imageDisplayLabel = computed(() => currentImageDisplay.value === 'full-bleed' ? 'Center image' : 'Expand image')
const currentGalleryDisplay = computed(() => props.editor?.getAttributes('imageGallery')?.display || 'center')
const galleryDisplayLabel = computed(() => currentGalleryDisplay.value === 'full-bleed' ? 'Center gallery' : 'Expand gallery')

function toggleImageDisplay() {
  if (!props.editor) return
  props.editor.commands.updateAttributes('image', { display: currentImageDisplay.value === 'full-bleed' ? 'center' : 'full-bleed' })
}

function toggleGalleryDisplay() {
  if (!props.editor) return
  props.editor.commands.updateAttributes('imageGallery', { display: currentGalleryDisplay.value === 'full-bleed' ? 'center' : 'full-bleed' })
}

// Current separator dashed attribute helper
const currentSeparatorDashed = computed(() => {
  if (!props.editor) return false
  const v = props.editor.getAttributes('separator')?.dashed
  return v === true || v === 'true'
})

const currentHorizontalCardPosition = computed(() => props.editor?.getAttributes('horizontalCard')?.imagePosition || 'left')
function setHorizontalCardImagePosition(position: 'left' | 'right') {
  if (!props.editor) return
  props.editor.chain().focus().updateAttributes('horizontalCard', { imagePosition: position }).run()
}

// Formatting state and helpers for bubble menu when inside a horizontal card
const isBoldActive = computed(() => props.editor?.isActive('bold'))
const isItalicActive = computed(() => props.editor?.isActive('italic'))
const isStrikeActive = computed(() => props.editor?.isActive('strike'))
const isHeadingActive = computed(() => props.editor?.isActive('heading', { level: 3 }))



// Upload helpers (shared composable state)
const { addUploading, updateUploading, removeUploading, uploadFileWithProgress } = useEditorImages()
const currentRoute = useRoute()

function triggerAi(action: AICommand) {
  if (!props.onAiCommand || !props.aiEnabled || props.aiLoading) return
  props.onAiCommand(action)
}

const linkVisible = computed(() => Boolean(props.editor?.isActive('link') && manualLinkOpen.value))

function onEditorKeydown(event: KeyboardEvent) {
  if (typeof event.key !== 'string') return

  const isLinkShortcut = (event.metaKey || event.ctrlKey)
    && event.key.toLowerCase() === 'k'
    && !event.altKey
    && !event.shiftKey
  if (!isLinkShortcut || !props.editor) return

  event.preventDefault()
  event.stopPropagation()
  setLink()
}

let editorRoot: HTMLElement | undefined
onMounted(() => {
  editorRoot = props.editor?.view.dom
  editorRoot?.addEventListener('keydown', onEditorKeydown)
})

onBeforeUnmount(() => {
  editorRoot?.removeEventListener('keydown', onEditorKeydown)
  if (menuResizeFrame !== null) cancelAnimationFrame(menuResizeFrame)
  if (clearMenuSizeTimer !== null) clearTimeout(clearMenuSizeTimer)
})

// Keep track of the color popover visibility so the bubble menu can remain open
const colorVisible = ref(false)

function setLink() {
  if (!props.editor) return
  const previousUrl = props.editor.getAttributes('link').href
  linkUrl.value = previousUrl || ''
  if (props.editor.isActive('link')) {
    manualLinkOpen.value = true
    return
  }
  const { from, empty } = props.editor.state.selection
  if (!empty) { props.editor.chain().focus().extendMarkRange('link').setLink({ href: '' }).run(); manualLinkOpen.value = true; return }
  const placeholder = 'link'
  props.editor.chain().focus().insertContentAt(from, placeholder).setTextSelection({ from, to: from + placeholder.length }).extendMarkRange('link').setLink({ href: '' }).run()
  manualLinkOpen.value = true
}

function updateLink() {
  const current = props.editor
  if (!current) return

  const href = linkUrl.value.trim()
  if (href) current.chain().focus().extendMarkRange('link').setLink({ href }).run()
  else current.chain().focus().extendMarkRange('link').unsetLink().run()
  manualLinkOpen.value = false
}

function openLinkInNewTab() {
  const href = openableLinkUrl.value
  if (!href) return

  window.open(href, '_blank', 'noopener,noreferrer')
}

function removeLink() {
  const current = props.editor
  if (!current) return

  current.chain().focus().extendMarkRange('link').unsetLink().run()
  linkUrl.value = ''
  manualLinkOpen.value = false
}

function closeLinkForm() {
  const current = props.editor
  if (current?.isActive('link') && !current.getAttributes('link').href) {
    current.chain().focus().extendMarkRange('link').unsetLink().run()
  } else {
    current?.commands.focus()
  }
  manualLinkOpen.value = false
}

function getBubbleMenuElement(): HTMLElement | null {
  const editorElement = props.editor?.view.dom
  return editorElement?.closest('.post-content')?.querySelector<HTMLElement>('.bubble-menu') ?? null
}

function measureBubbleMenuSize(menu: HTMLElement, content: HTMLElement) {
  const styles = window.getComputedStyle(menu)
  const horizontalExtras = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']
    .reduce((total, property) => total + (Number.parseFloat(styles[property as keyof CSSStyleDeclaration] as string) || 0), 0)
  const verticalExtras = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
    .reduce((total, property) => total + (Number.parseFloat(styles[property as keyof CSSStyleDeclaration] as string) || 0), 0)
  const contentRect = content.getBoundingClientRect()

  return {
    width: contentRect.width + horizontalExtras,
    height: contentRect.height + verticalExtras,
  }
}

function measureLinkFormSize(menu: HTMLElement) {
  const form = menu.querySelector<HTMLElement>('.link-popover')
  if (!form) return null

  const clone = form.cloneNode(true) as HTMLElement
  Object.assign(clone.style, {
    position: 'fixed',
    top: '0',
    left: '-10000px',
    width: 'max-content',
    transform: 'none',
    visibility: 'hidden',
    opacity: '0',
    transition: 'none',
  })
  clone.querySelector<HTMLElement>('.link-url-input')?.style.setProperty('transition', 'none')
  document.body.append(clone)
  const size = measureBubbleMenuSize(menu, clone)
  clone.remove()

  return size
}

function applyBubbleMenuSize(menu: HTMLElement, size: { width: number; height: number }) {
  const previousWidth = bubbleMenuSize.value?.width ?? menu.getBoundingClientRect().width
  const currentLeft = Number.parseFloat(menu.style.left)

  if (Number.isFinite(currentLeft) && previousWidth !== size.width) {
    menu.style.left = `${currentLeft + (previousWidth - size.width) / 2}px`
  }

  bubbleMenuSize.value = size
  menu.style.setProperty('--bubble-menu-width', `${size.width}px`)
  menu.style.setProperty('--bubble-menu-height', `${size.height}px`)
}

function clearBubbleMenuSize(menu: HTMLElement | null) {
  bubbleMenuSize.value = null
  menu?.style.removeProperty('--bubble-menu-width')
  menu?.style.removeProperty('--bubble-menu-height')
}

function onBubbleMenuTransitionEnd(event: TransitionEvent) {
  if (event.target !== event.currentTarget || event.propertyName !== 'width' || !props.editor) return

  updateBubbleMenuPosition()
}

function updateBubbleMenuPosition() {
  const current = props.editor
  if (!current || !getBubbleMenuElement()) return

  current.view.dispatch(current.state.tr.setMeta(bubbleMenuPluginKey, 'updatePosition'))
}

function scheduleBubbleMenuResize(showingLinkForm: boolean) {
  if (menuResizeFrame !== null) cancelAnimationFrame(menuResizeFrame)

  menuResizeFrame = requestAnimationFrame(() => {
    menuResizeFrame = null

    const menu = getBubbleMenuElement()
    if (!menu) return

    if (showingLinkForm) {
      const size = measureLinkFormSize(menu)
      if (size) {
        applyBubbleMenuSize(menu, size)
        updateBubbleMenuPosition()
      }
      return
    }

    const toolbar = menu.querySelector<HTMLElement>('.bubble-menu__toolbar')
    if (toolbar) {
      applyBubbleMenuSize(menu, measureBubbleMenuSize(menu, toolbar))
      updateBubbleMenuPosition()
    }
  })
}

const bubbleMenuOptions = {
  placement: 'top' as const,
  onShow: () => {
    if (linkVisible.value) scheduleBubbleMenuResize(true)
  },
}

watch(linkVisible, async (showing) => {
  const menu = getBubbleMenuElement()
  if (menu) {
    const rect = menu.getBoundingClientRect()
    applyBubbleMenuSize(menu, { width: rect.width, height: rect.height })
  }

  if (clearMenuSizeTimer !== null) {
    clearTimeout(clearMenuSizeTimer)
    clearMenuSizeTimer = null
  }

  await nextTick()

  if (menu) scheduleBubbleMenuResize(showing)

  if (!showing) {
    manualLinkOpen.value = false
    clearMenuSizeTimer = setTimeout(() => {
      if (!linkVisible.value) clearBubbleMenuSize(menu)
      clearMenuSizeTimer = null
    }, 240)
    return
  }

  linkUrl.value = props.editor?.getAttributes('link').href || ''
  await nextTick()
  const el = linkInput.value?.$el || linkInput.value
  const input = el?.querySelector?.('input')
  input?.focus()
  const val = input?.value
  input?.setSelectionRange?.(val?.length ?? 0, val?.length ?? 0)
})

watch(linkInputWidth, async () => {
  if (!linkVisible.value) return
  await nextTick()
  scheduleBubbleMenuResize(true)
}, { flush: 'post' })

watch(openableLinkUrl, async () => {
  if (!linkVisible.value) return
  await nextTick()
  scheduleBubbleMenuResize(true)
}, { flush: 'post' })

// Keep formatting menu open when there's a selection or manual link editing
function shouldShowMenu(ctx: { state: EditorState; editor: TiptapEditor }) {
  if (!props.editable) return false
  const { state, editor } = ctx

  // If the current selection is a node and that node is an image, show the image menu.
  // Use the passed-in state.selection (ctx.state) rather than the outer computed which
  // references props.editor to avoid timing/staleness issues.
  const sel = state.selection as BetterSelection
  const selectionIsImage = !!sel && !!sel.node && sel.node.type?.name === 'image'
  if (selectionIsImage) return true

  const selectionIsAudio = !!sel && !!sel.node && sel.node.type?.name === 'audio'
  if (selectionIsAudio) return true

  const selectionIsSeparator = !!sel && !!sel.node && sel.node.type?.name === 'separator'
  if (selectionIsSeparator) return true

  const selectionIsHorizontalCard = !!sel && !!sel.node && sel.node.type?.name === 'horizontalCard'
  if (selectionIsHorizontalCard) return true

  if (editor.isActive('table')) {
    const focusIsInBubbleMenu = Boolean(document.activeElement?.closest('.bubble-menu'))
    return editor.isFocused || tableAppearanceMenuOpen.value || focusIsInBubbleMenu
  }

  // For formatting menu: only show if there is an actual range selection (not a collapsed cursor),
  // or when the link editor/color popover is active.
  const { empty } = state.selection
  return !empty || (editor.isActive('link') && manualLinkOpen.value) || colorVisible.value
}

// Ensure the caret is positioned inside the horizontal card's inner paragraph when toggling marks
function ensureInnerSelectionForCard() {
  if (!props.editor) return
  try {
    const sel = props.editor.state.selection as any
    if (sel && sel.node && sel.node.type?.name === 'horizontalCard') {
      const pos = sel.from
      props.editor.chain().focus().setTextSelection(pos + 2).run()
    }
  } catch (e) { /* ignore */ }
}

function toggleCardBold() { ensureInnerSelectionForCard(); if (!props.editor) return; props.editor.chain().focus().toggleBold().run() }
function toggleCardItalic() { ensureInnerSelectionForCard(); if (!props.editor) return; props.editor.chain().focus().toggleItalic().run() }
function toggleCardStrike() { ensureInnerSelectionForCard(); if (!props.editor) return; props.editor.chain().focus().toggleStrike().run() }
function toggleCardHeading() { ensureInnerSelectionForCard(); if (!props.editor) return; if (props.editor.isActive('heading', { level: 3 })) props.editor.chain().focus().setParagraph().run(); else props.editor.chain().focus().setHeading({ level: 3 }).run() }

function downloadSelectedImage() {
  const src = props.editor?.getAttributes('image')?.src
  if (!src) return
  const a = document.createElement('a')
  a.href = src
  a.download = src.split('/').pop() || 'image'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function triggerReplace() {
  fileInput.value?.click()
}

async function onFilePicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !props.editor || !props.editable) return
  const editor = props.editor
  const generation = editorInteractionGeneration
  const identifier = props.identifier || String(currentRoute.params.identifier || '')
  const uploadId = addUploading(file.name)
  try {
    if (identifier) {
      try {
        const json = await uploadFileWithProgress(identifier, file, (p: number) => updateUploading(uploadId, p), uploadId)
        const src = json?.image?.src
        if (src) {
          if (canEditInGeneration(generation)) editor.chain().focus().updateAttributes('image', { src }).run()
          return
        }
      } catch (err: any) {
        if (err && typeof err === 'object' && (err as any).aborted) return
      }
    }
    // fallback base64
    const fr = new FileReader()
    fr.readAsDataURL(file)
    fr.onload = () => {
      if (canEditInGeneration(generation)) editor.chain().focus().updateAttributes('image', { src: fr.result }).run()
    }
  } finally {
    removeUploading(uploadId)
    input.value = ''
  }
}

function deleteSelectedImage() {
  if (!props.editor) return
  props.editor.chain().focus().deleteSelection().run()
}

async function copyImageUrl() {
  const src = props.editor?.getAttributes('image')?.src
  if (!src) return

  const ok = await copyImageToClipboard(src) ; if (!ok) return
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}

function triggerReplaceAudio() {
  audioFileInput.value?.click()
}

async function onAudioFilePicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !props.editor || !props.editable) return
  const editor = props.editor
  const generation = editorInteractionGeneration
  const identifier = props.identifier || String(currentRoute.params.identifier || '')

  if (!identifier) {
    // fallback: base64
    const fr = new FileReader()
    fr.readAsDataURL(file)
    fr.onload = () => {
      if (canEditInGeneration(generation)) editor.chain().focus().updateAttributes('audio', { src: fr.result }).run()
    }
    input.value = ''
    return
  }

  // Try server upload
  try {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(`/api/posts/${encodeURIComponent(identifier)}/audios`, { method: 'POST', body: form })
    const json = await res.json()
    if (res.ok && json?.audio?.src) {
      if (canEditInGeneration(generation)) editor.chain().focus().updateAttributes('audio', { src: json.audio.src }).run()
    } else {
      // fallback base64
      const fr = new FileReader()
      fr.readAsDataURL(file)
      fr.onload = () => {
        if (canEditInGeneration(generation)) editor.chain().focus().updateAttributes('audio', { src: fr.result }).run()
      }
    }
  } catch (err) {
    // fallback base64
    const fr = new FileReader()
    fr.readAsDataURL(file)
    fr.onload = () => {
      props.editor?.chain().focus().updateAttributes('audio', { src: fr.result }).run()
    }
  } finally {
    input.value = ''
  }
}

let editorInteractionGeneration = 0
watch(() => props.editable, () => { editorInteractionGeneration += 1 }, { flush: 'sync' })

function canEditInGeneration(generation: number) {
  return props.editable && generation === editorInteractionGeneration
}

function deleteSelectedAudio() {
  if (!props.editor) return
  props.editor.chain().focus().deleteSelection().run()
}

function toggleSeparatorDashed() {
  if (!props.editor) return
  const attrs = props.editor.getAttributes('separator')
  const dashed = attrs?.dashed === true || attrs?.dashed === 'true'
  props.editor.chain().focus().updateAttributes('separator', { dashed: !dashed }).run()
}

function deleteSelectedSeparator() {
  if (!props.editor) return
  props.editor.chain().focus().deleteSelection().run()
}

function deleteSelectedHorizontalCard() {
  if (!props.editor) return
  props.editor.chain().focus().deleteSelection().run()
}

/**
 * Reset the selection's content.
 */
function resetEditor() {
  if (!props.editor) return
  const ed = props.editor ; if (!ed) return
  const { from, to, empty } = ed.state.selection

  // If selection is not empty: extract plain text, delete selection, insert plain text back (clearing marks/nodes)
  if (!empty) {
    const txt = ed.state.doc.textBetween(from, to, '', '\n')
    try {
      ed.chain().focus().deleteRange({ from, to }).insertContentAt(from, txt).setParagraph().run()
    } catch (err) {
      try { ed.commands.deleteRange({ from, to }); ed.commands.insertContentAt(from, txt) } catch {}
    }
    return
  }

  // If selection is empty: reset the current block (node) that contains the cursor.
  try {
    const $from = ed.state.selection.$from
    const depth = $from.depth
    const start = $from.start(depth)
    const end = $from.end(depth)
    // extract plain text of block
    const blockText = ed.state.doc.textBetween(start, end, '', '\n')
    // replace block with a plain paragraph containing the same text but without formatting
    try {
      ed.chain().focus().deleteRange({ from: start, to: end }).insertContentAt(start, blockText).setParagraph().run()
    } catch (err) {
      try { ed.commands.deleteRange({ from: start, to: end }); ed.commands.insertContentAt(start, blockText) } catch {}
    }
  } catch (err) { /* swallow any errors for robustness */ }
}
</script>

<style>
@layer components {

/* Tiptap styles for this component. */
.bubble-menu, .floating-menu { @apply bg-background border border-border rounded-lg shadow-lg flex items-center gap-1 p-1; }
.bubble-menu { width: var(--bubble-menu-width, max-content) !important; height: var(--bubble-menu-height, auto); transition: width 200ms cubic-bezier(0.2, 0.8, 0.2, 1), height 160ms ease, left 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.link-popover { display: flex; align-items: center; gap: 4px; }
.bubble-menu button, .floating-menu > button, .link-popover button { @apply p-1.5 rounded-md text-foreground/80 hover:bg-muted transition-colors flex items-center justify-center min-w-[28px]; }
.bubble-menu button:hover, .floating-menu > button:hover, .link-popover button:hover { color: var(--site-color-accent); }
.bubble-menu button.is-active, .floating-menu > button.is-active, .link-popover button.is-active { background: color-mix(in srgb, var(--site-color-accent) 12%, var(--site-color-background)); color: var(--site-color-accent); }
.bubble-menu .divider, .link-popover .divider { @apply w-px h-5 bg-border mx-1; }
.bubble-menu__toolbar { display: flex; flex: 0 0 auto; align-items: center; gap: 4px; opacity: 1; transition: opacity 160ms ease, visibility 0s linear; }
.bubble-menu__toolbar.is-link-editing { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); visibility: hidden; opacity: 0; pointer-events: none; transition: opacity 160ms ease, visibility 0s linear 160ms; }
.post-content:has(.bubble-menu.is-link-editing) .editor-drag-handle { visibility: hidden; pointer-events: none; }
.bubble-menu .link-popover { position: absolute; top: 50%; left: 50%; z-index: 1; width: max-content; transform: translate(-50%, -50%); white-space: nowrap; }
.link-form-enter-active, .link-form-leave-active { transition: opacity 160ms ease, transform 160ms ease; }
.link-form-enter-from, .link-form-leave-to { opacity: 0; transform: translate(-50%, calc(-50% + 4px)) scale(0.98); }
.link-popover .link-url-input { max-width: min(44ch, calc(100vw - 180px)); transition: width 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.menu-block-type .n-dropdown-menu__trigger { @apply p-0 min-w-[120px]; }

@media (prefers-reduced-motion: reduce) {
  .bubble-menu, .bubble-menu__toolbar, .bubble-menu .link-popover, .link-popover .link-url-input { transition: none !important; }
  .link-form-enter-from, .link-form-leave-to { transform: translate(-50%, -50%); }
}
}
</style>
