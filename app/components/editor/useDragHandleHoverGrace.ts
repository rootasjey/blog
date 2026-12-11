import { onBeforeUnmount } from 'vue'

export interface DragHandleEditorApi {
  isDestroyed: boolean
  state: { tr: { setMeta: (key: string, value: unknown) => unknown } }
  view: { dom: HTMLElement; dispatch: (transaction: any) => void }
  commands: unknown
}

const HIDE_DELAY_MS = 350
const MAX_GRACE_MS = 1200
const PROGRESS_THRESHOLD_PX = 3

type PointerZone = 'editor' | 'handle' | 'popup' | 'outside'

export function useDragHandleHoverGrace() {
  let editor: DragHandleEditorApi | null = null
  let editorElement: HTMLElement | null = null
  let hideTimer: number | null = null
  let graceStartedAt: number | null = null
  let closestHandleDistance = Number.POSITIVE_INFINITY
  let lastPointer = { x: 0, y: 0 }
  let active = false
  let temporarilyLocked = false

  function getHandleElement(): HTMLElement | null {
    return editorElement?.parentElement?.querySelector<HTMLElement>('.editor-drag-handle') ?? null
  }

  function isDomNode(target: EventTarget | null): target is Node {
    return typeof Node !== 'undefined' && target instanceof Node
  }

  function getPointerZone(target: EventTarget | null): PointerZone {
    if (isDomNode(target) && editorElement?.contains(target)) return 'editor'

    const handle = getHandleElement()
    if (isDomNode(target) && handle?.parentElement?.contains(target)) return 'handle'

    if (typeof Element !== 'undefined' && target instanceof Element) {
      if (target.closest('[data-reka-popper-content-wrapper]')) return 'popup'
    }

    return 'outside'
  }

  function getDistanceToHandle(x: number, y: number): number {
    const handle = getHandleElement()
    if (!handle) return Number.POSITIVE_INFINITY

    const rect = handle.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    return Math.hypot(x - centerX, y - centerY)
  }

  function clearHideTimer(): void {
    if (hideTimer === null) return

    window.clearTimeout(hideTimer)
    hideTimer = null
  }

  function setTemporaryLock(locked: boolean): void {
    if (temporarilyLocked === locked) return

    temporarilyLocked = locked
    if (!editor || editor.isDestroyed) return

    const commandName = locked ? 'lockDragHandle' : 'unlockDragHandle'
    if (runEditorCommand(commandName)) return

    editor.view.dispatch(editor.state.tr.setMeta('lockDragHandle', locked))
  }

  function runEditorCommand(name: string, ...args: unknown[]): boolean {
    if (!editor) return false

    const command = (editor.commands as Record<string, unknown>)[name]
    if (typeof command !== 'function') return false

    command.apply(editor.commands, args)
    return true
  }

  function resetGrace(unlock: boolean): void {
    clearHideTimer()
    graceStartedAt = null
    closestHandleDistance = Number.POSITIVE_INFINITY

    if (unlock) setTemporaryLock(false)
  }

  function hideHandle(): void {
    hideTimer = null
    if (!active || !editor || editor.isDestroyed) {
      resetGrace(false)
      return
    }

    const hoveredElement = document.elementFromPoint(lastPointer.x, lastPointer.y)
    if (getPointerZone(hoveredElement) !== 'outside') {
      resetGrace(true)
      return
    }

    graceStartedAt = null
    closestHandleDistance = Number.POSITIVE_INFINITY
    setTemporaryLock(false)
    if (!runEditorCommand('setMeta', 'hideDragHandle', true)) {
      editor.view.dispatch(editor.state.tr.setMeta('hideDragHandle', true))
    }
  }

  function scheduleHide(): void {
    clearHideTimer()
    if (graceStartedAt === null) return

    const elapsed = Date.now() - graceStartedAt
    const remaining = MAX_GRACE_MS - elapsed
    if (remaining <= 0) {
      hideHandle()
      return
    }

    hideTimer = window.setTimeout(hideHandle, Math.min(HIDE_DELAY_MS, remaining))
  }

  function beginGrace(x: number, y: number): void {
    if (!active || !editor || editor.isDestroyed) return

    lastPointer = { x, y }
    if (graceStartedAt === null) {
      graceStartedAt = Date.now()
      closestHandleDistance = getDistanceToHandle(x, y)
    }

    setTemporaryLock(true)
    scheduleHide()
  }

  function onEditorMouseLeave(event: MouseEvent): void {
    beginGrace(event.clientX, event.clientY)
  }

  function onDocumentMouseMove(event: MouseEvent): void {
    if (!active) return

    lastPointer = { x: event.clientX, y: event.clientY }
    const zone = getPointerZone(event.target)
    if (zone !== 'outside') {
      resetGrace(true)
      return
    }

    if (graceStartedAt === null) {
      beginGrace(event.clientX, event.clientY)
      return
    }

    const distance = getDistanceToHandle(event.clientX, event.clientY)
    const elapsed = Date.now() - graceStartedAt
    if (elapsed < MAX_GRACE_MS && distance <= closestHandleDistance - PROGRESS_THRESHOLD_PX) {
      closestHandleDistance = distance
      scheduleHide()
    }
  }

  function detachListeners(): void {
    editorElement?.removeEventListener('mouseleave', onEditorMouseLeave, true)
    document.removeEventListener('mousemove', onDocumentMouseMove, true)
    editorElement = null
  }

  function update(editorInstance: DragHandleEditorApi, node: unknown): void {
    if (editor && editor !== editorInstance) {
      resetGrace(false)
      setTemporaryLock(false)
      detachListeners()
    }

    editor = editorInstance
    active = Boolean(node)

    if (!active) {
      resetGrace(false)
      temporarilyLocked = false
      detachListeners()
      return
    }

    if (editorElement !== editorInstance.view.dom) {
      detachListeners()
      editorElement = editorInstance.view.dom
      editorElement.addEventListener('mouseleave', onEditorMouseLeave, true)
      document.addEventListener('mousemove', onDocumentMouseMove, true)
    }

    if (!temporarilyLocked) resetGrace(false)
  }

  function dispose(): void {
    resetGrace(false)
    detachListeners()
    active = false
    setTemporaryLock(false)
    editor = null
  }

  onBeforeUnmount(dispose)

  return { update }
}
