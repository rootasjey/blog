<template>
  <div class="site-editor-toolbar crop-controls" @keydown.esc="$emit('cancel')">
    <div class="crop-options">
      <button
        v-for="(icon, format) in icons"
        :key="format"
        type="button"
        :aria-label="$ts('pages.postEditor.crop.' + format)"
        :aria-pressed="layout.format === format"
        :disabled="saving"
        @click="layout = { ...layout, format }"
      >
        <NIcon :name="icon" />
        <span class="format-name">{{ $ts('pages.postEditor.crop.' + format) }}</span>
      </button>
      <button type="button" :aria-pressed="layout.wide" :disabled="saving" @click="layout = { ...layout, wide: !layout.wide }">
        <NIcon name="i-lucide-move-horizontal" />
        {{ $ts('pages.postEditor.crop.wide') }}
      </button>
    </div>
    <div class="crop-options">
      <button type="button" :disabled="saving" :title="$ts('pages.postEditor.crop.center')" :aria-label="$ts('pages.postEditor.crop.center')" @click="layout = { ...layout, x: 50, y: 50 }">
        <NIcon name="i-lucide-scan" />
      </button>
      <button type="button" :disabled="saving" @click="$emit('cancel')">{{ $ts('pages.postEditor.cancel') }}</button>
      <button type="button" class="save" :disabled="saving" @click="$emit('save')">{{ $ts('common.save') }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CoverLayout } from '~~/shared/utils/cover-layout'

const layout = defineModel<CoverLayout>({ required: true })
defineProps<{ saving: boolean }>()
defineEmits<{ save: []; cancel: [] }>()
const icons = {
  landscape: 'i-lucide-rectangle-horizontal',
  square: 'i-lucide-square',
  portrait: 'i-lucide-rectangle-vertical',
}
</script>

<style scoped>
.crop-controls, .crop-options, button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
}
.crop-controls { gap: 8px; }
.crop-options {
  padding: 4px;
  box-shadow: 0 6px 20px rgb(0 0 0 / 15%);
  background: var(--site-color-background);
  border: 1px solid var(--site-color-border);
  border-radius: 14px;
}
button {
  padding: 8px 10px;
  min-height: 36px;
  color: var(--site-color-text);
  font-size: 13px;
  border-radius: 10px;
  cursor: pointer;
}
button:hover { background: var(--site-color-hover-background); }
button[aria-pressed="true"] {
  color: var(--site-color-accent);
  background: color-mix(in srgb, var(--site-color-accent) 12%, transparent);
}
button.save { background: var(--site-color-accent); color: var(--site-color-background); }
button:disabled { opacity: .6; cursor: wait; }
@media (max-width: 720px) {
  .format-name { display: none; }
  .crop-options:first-child button { min-width: 40px; }
}
</style>
