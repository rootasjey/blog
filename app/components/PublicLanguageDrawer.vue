<template>
  <ClientOnly>
  <NDrawer v-model:open="open" direction="bottom" :title="$ts('pages.posts.languageFilter')" :description="description" :should-scale-background="false" :_drawer-content="drawerContent">
    <template #trigger>
      <button type="button" class="language-sheet-trigger" :aria-label="$ts('pages.posts.languageFilter')">
        <span>{{ selectedLabel }}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    </template>
    <template #header>
      <div class="language-sheet-header">
        <NDrawerTitle class="language-sheet-title" tabindex="-1">{{ $ts('pages.posts.languageFilter') }}</NDrawerTitle>
        <NDrawerDescription class="sr-only">{{ description }}</NDrawerDescription>
        <NDrawerClose as-child>
          <button type="button" class="language-sheet-close" :aria-label="locale === 'fr' ? 'Fermer' : 'Close'">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" /></svg>
          </button>
        </NDrawerClose>
      </div>
    </template>
    <template #body>
      <div class="language-sheet-body">
        <label class="sr-only" for="language-sheet-search">{{ searchLabel }}</label>
        <input id="language-sheet-search" v-model="search" type="search" class="language-sheet-search" :placeholder="searchLabel" autocomplete="off">
        <div class="language-sheet-options" role="radiogroup" :aria-label="$ts('pages.posts.languageFilter')">
          <label v-for="option in filteredOptions" :key="option.value" class="language-sheet-option" :class="{ 'is-selected': option.value === modelValue }">
            <input type="radio" name="post-language" :value="option.value" :checked="option.value === modelValue" @change="select(option.value)">
            <span>{{ option.label }}</span>
            <svg v-if="option.value === modelValue" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m4 10 4 4 8-8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </label>
        </div>
        <p v-if="!filteredOptions.length" class="language-sheet-empty">{{ locale === 'fr' ? 'Aucune langue' : 'No languages' }}</p>
      </div>
    </template>
    <template #footer><span /></template>
  </NDrawer>
  </ClientOnly>
</template>

<script setup lang="ts">
type Language = 'all' | 'fr' | 'en'
const props = defineProps<{ modelValue: Language; options: { value: Language; label: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: Language] }>()
const { $ts, $getLocale } = useI18n()
const locale = computed(() => $getLocale())
const description = computed(() => locale.value === 'fr' ? 'Choisissez la langue des articles.' : 'Choose the post language.')
const searchLabel = computed(() => locale.value === 'fr' ? 'Chercher une langue…' : 'Search languages…')
const open = ref(false)
const search = ref('')
const drawerContent = { class: 'language-sheet', onCloseAutoFocus: restoreTrigger }
const selectedLabel = computed(() => props.options.find(option => option.value === props.modelValue)?.label ?? '')
const filteredOptions = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return props.options.filter(option => option.label.toLocaleLowerCase().includes(query))
})
watch(open, async (value) => {
  if (!value) search.value = ''
  await nextTick()
  if (value) {
    document.querySelector<HTMLElement>('.language-sheet-title')?.focus({ preventScroll: true })
  }
})
function select(value: Language) {
  emit('update:modelValue', value)
  open.value = false
}
function restoreTrigger(event: Event) {
  event.preventDefault()
  document.querySelector<HTMLButtonElement>('.language-sheet-trigger')?.focus({ preventScroll: true })
}
</script>

<style>
@layer components {
.language-sheet-trigger { display: flex; width: 100%; min-height: 44px; align-items: center; justify-content: space-between; gap: 24px; padding: 8px 14px; border: 1px solid #deddd6; border-radius: 8px; background: #faf8ee; color: #191a1c; font: 14px/1.4 system-ui, sans-serif; }
.language-sheet-trigger svg { width: 16px; height: 16px; flex: none; }
.language-sheet-trigger:focus-visible, .language-sheet-close:focus-visible, .language-sheet-option:has(input:focus-visible) { outline: 2px solid #596b42; outline-offset: 2px; }
.language-sheet { max-height: 85dvh; overflow-y: auto; border: 0; border-radius: 18px 18px 0 0; background: #faf8ee; color: #191a1c; color-scheme: light; }
.language-sheet-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 20px 8px; }
.language-sheet-title { color: #191a1c; font: 700 24px/1.2 Georgia, serif; }
.language-sheet-close { display: grid; width: 44px; height: 44px; place-items: center; border: 0; border-radius: 50%; background: transparent; color: #191a1c; }
.language-sheet-close svg { width: 22px; height: 22px; }
.language-sheet-body { padding: 4px 20px calc(24px + env(safe-area-inset-bottom)); }
.language-sheet-search { width: 100%; min-height: 46px; padding: 10px 12px; border: 1px solid #c8c9bc; border-radius: 8px; background: #faf8ee; color: #191a1c; font: 16px/1.4 system-ui, sans-serif; }
.language-sheet-search:focus { outline: 2px solid #596b42; outline-offset: 2px; }
.language-sheet-options { display: grid; gap: 4px; margin-top: 16px; }
.language-sheet-option { position: relative; display: flex; min-height: 48px; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 0; border-radius: 8px; background: transparent; color: #191a1c; text-align: left; font: 16px/1.4 system-ui, sans-serif; }
.language-sheet-option input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.language-sheet-option.is-selected { background: #e8ebdf; color: #40532e; }
.language-sheet-option svg { width: 20px; height: 20px; flex: none; }
.language-sheet-empty { margin: 20px 0 4px; color: #595a55; font: 15px/1.4 system-ui, sans-serif; }
}
</style>
