<template>
  <NDialog v-if="dialog" v-model:open="open" modal>
    <NDialogContent
      class="max-w-3xl max-h-[85dvh] overflow-y-auto"
      :_dialog-close="{ ariaLabel: $ts('common.close') }"
      @close-auto-focus="focusToolbar"
    >
      <NDialogHeader class="pr-6">
        <NDialogTitle>{{ $ts('pages.postEditor.proposalsTitle') }}</NDialogTitle>
        <NDialogDescription>{{ $ts('pages.postEditor.proposalsDescription') }}</NDialogDescription>
      </NDialogHeader>
      <slot />
    </NDialogContent>
  </NDialog>
  <section v-else aria-labelledby="post-proposals-heading">
    <h2 id="post-proposals-heading">{{ $ts('pages.postEditor.proposalsTitle') }}</h2>
    <p class="text-sm opacity-70 mb-4">{{ $ts('pages.postEditor.proposalsDescription') }}</p>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{ dialog: boolean }>()
const open = defineModel<boolean>('open')

function focusToolbar() {
  document.getElementById('post-editor-more-actions')?.focus({ preventScroll: true })
}
</script>
