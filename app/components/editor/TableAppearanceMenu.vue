<template>
  <div class="flex items-center gap-2">
    <span class="text-sm font-medium px-2">Table</span>
    <NDropdownMenu modal :items="appearanceDropdownItems" @update:open="emit('update:open', $event)">
      <NButton
        btn="~"
        class="flex items-center gap-1 px-2 py-1 hover:bg-muted rounded text-sm font-medium min-w-[150px]"
        aria-label="Table appearance"
      >
        <span class="flex-1 text-left">{{ currentAppearanceLabel }}</span>
        <span class="i-lucide-chevron-down text-xs opacity-50" />
      </NButton>
    </NDropdownMenu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import type { TableBorderStyle } from './TableWithAppearance'

const props = defineProps<{ editor: Editor }>()
const emit = defineEmits<{ 'update:open': [open: boolean] }>()

const appearanceOptions: Array<{ value: TableBorderStyle; label: string }> = [
  { value: 'auto', label: 'Automatic' },
  { value: 'horizontal', label: 'Horizontal only' },
  { value: 'vertical', label: 'Vertical dividers' },
]

const currentAppearance = computed<TableBorderStyle>(() => {
  const value = props.editor.getAttributes('table').borderStyle
  const selectedOption = appearanceOptions.find(option => option.value === value)
  return selectedOption?.value ?? 'auto'
})

const currentAppearanceLabel = computed(() =>
  appearanceOptions.find(option => option.value === currentAppearance.value)?.label ?? 'Automatic',
)

const appearanceDropdownItems = computed(() => appearanceOptions.map(option => ({
  label: option.label,
  trailing: currentAppearance.value === option.value ? 'i-ph-check' : undefined,
  onSelect: () => setAppearance(option.value),
})))

function setAppearance(borderStyle: TableBorderStyle) {
  props.editor.chain().focus().updateAttributes('table', { borderStyle }).run()
}
</script>
