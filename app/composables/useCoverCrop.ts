import { defaultCoverLayout, type CoverLayout } from '~~/shared/utils/cover-layout'
import { coverOverflow, moveCover } from '~/utils/coverLayout'

export function useCoverCrop() {
  const draft = ref<CoverLayout | null>(null)
  const saving = ref(false)
  const canMove = ref(false)
  const surface = ref<HTMLElement>()
  let drag: { id: number; left: number; top: number; start: CoverLayout } | undefined

  function checkOverflow() {
    const image = surface.value?.querySelector('img')
    if (!image) return
    const { x, y } = coverOverflow(image)
    canMove.value = x >= 1 || y >= 1
  }

  async function begin(layout?: CoverLayout) {
    draft.value = { ...(layout ?? defaultCoverLayout) }
    await nextTick()
    surface.value?.focus({ preventScroll: true })
  }

  watch(
    [() => draft.value?.format, () => draft.value?.wide],
    () => {
      if (!draft.value) return
      checkOverflow()
      surface.value?.scrollIntoView({ block: 'center' })
    },
    { flush: 'post' },
  )

  function cancel() {
    if (!saving.value) draft.value = null
    drag = undefined
  }

  function startDrag(event: PointerEvent) {
    if (!draft.value || !canMove.value || saving.value || !event.isPrimary || event.button !== 0) return
    surface.value?.setPointerCapture(event.pointerId)
    drag = { id: event.pointerId, left: event.clientX, top: event.clientY, start: draft.value }
  }

  function reposition(start: CoverLayout, dx: number, dy: number) {
    const image = surface.value?.querySelector('img')
    if (!image || saving.value) return
    const overflow = coverOverflow(image)
    draft.value = {
      ...start,
      x: moveCover(start.x, dx, overflow.x),
      y: moveCover(start.y, dy, overflow.y),
    }
  }

  function onDrag(event: PointerEvent) {
    if (drag?.id !== event.pointerId || !draft.value) return
    reposition(drag.start, event.clientX - drag.left, event.clientY - drag.top)
  }

  function onKeydown(event: KeyboardEvent) {
    if (!draft.value) return
    if (event.key === 'Escape') return cancel()
    if (!event.key.startsWith('Arrow')) return
    const step = event.shiftKey ? 40 : 10
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const offset = offsets[event.key]
    if (!offset) return
    event.preventDefault()
    reposition(draft.value, ...offset)
  }

  function endDrag() {
    drag = undefined
  }

  return {
    draft, saving, surface, canMove,
    begin, cancel, checkOverflow,
    startDrag, onDrag, endDrag, onKeydown,
  }
}
