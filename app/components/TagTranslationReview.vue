<template>
  <NDialog v-model:open="open" modal :dismissible="!busy">
    <NDialogContent class="max-w-2xl max-h-[88dvh] overflow-y-auto" :dismissible="!busy" :show-close="!busy">
      <NDialogHeader>
        <NDialogTitle>{{ $ts('pages.tags.translations') }}</NDialogTitle>
        <NDialogDescription>{{ $ts('pages.tags.reviewHelp') }}</NDialogDescription>
      </NDialogHeader>
      <div class="review">
        <div class="filters">
          <select v-model="language" :disabled="busy" :aria-label="$ts('pages.tags.languageTabs')">
            <option value="all">{{ $ts('pages.tags.allLanguages') }}</option>
            <option v-for="target in targets" :key="target" :value="target">{{ languageNames[target] }}</option>
          </select>
          <label>
            <input v-model="includeCopies" type="checkbox" :disabled="busy || started" />
            {{ $ts('pages.tags.includeCopies') }}
          </label>
        </div>
        <p v-if="!visible.length">{{ $ts('pages.tags.noMissing') }}</p>
        <template v-else>
          <label class="select-all">
            <input type="checkbox" :checked="allSelected" :disabled="busy || !available.length" @change="toggleAll" />
            {{ $ts('pages.tags.selectAll') }} · {{ selected.length }}/{{ available.length }}
          </label>
          <div class="rows">
            <div v-for="row in visible" :key="row.id + row.target" class="entry">
              <label>
                <input v-model="row.selected" type="checkbox" :disabled="busy || row.saved" />
                <strong>{{ row.name }}</strong>
                <span>{{ languageNames[row.target] }}</span>
                <NIcon v-if="row.saved" name="i-ph-check-circle" class="text-green-600" />
              </label>
              <div v-for="field in row.fields" :key="field.key">
                <small v-if="field.kind === 'description'">{{ field.source }}</small>
                <small v-if="field.previous">{{ $ts('pages.tags.existing') }} {{ field.previous }}</small>
                <input
                  v-if="row.ready"
                  v-model="field.value"
                  type="text"
                  :aria-label="row.name + ' · ' + field.key"
                  :disabled="busy || row.saved"
                />
              </div>
              <small v-if="row.error" role="alert">{{ row.error }}</small>
            </div>
          </div>
        </template>
        <p v-if="status" role="status">{{ status }}</p>
        <div class="actions">
          <NButton v-if="busy" btn="ghost-gray" @click="stop = true">{{ $ts('pages.tags.stop') }}</NButton>
          <NButton v-else btn="ghost-gray" @click="open = false">{{ $ts('common.close') }}</NButton>
          <NButton :disabled="busy || !pending.length" btn="outline-gray" leading="i-ph-sparkle" @click="run('generate')">
            {{ $ts('pages.tags.generate') }} ({{ pending.length }})
          </NButton>
          <NButton :disabled="busy || !ready.length" btn="solid-black" @click="run('save')">
            {{ $ts('common.save') }} ({{ ready.length }})
          </NButton>
        </div>
      </div>
    </NDialogContent>
  </NDialog>
</template>

<script setup lang="ts">
import type { ApiTag } from '~~/shared/types/tags'
import { targets, languageNames, suggestTagTranslation, translationRows } from '~/utils/tagTranslations'

const props = defineProps<{ tags: ApiTag[] }>()
const emit = defineEmits<{ saved: [tag: ApiTag] }>()
const open = defineModel<boolean>('open')
const { $ts } = useI18n()
const language = ref('all')
const includeCopies = ref(false)
const rows = ref<ReturnType<typeof translationRows>>([])
const busy = ref(false)
const stop = ref(false)
const status = ref('')
const visible = computed(() => rows.value.filter(row => language.value === 'all' || row.target === language.value))
const available = computed(() => visible.value.filter(row => !row.saved))
const selected = computed(() => available.value.filter(row => row.selected))
const pending = computed(() => selected.value.filter(row => !row.ready))
const ready = computed(() => selected.value.filter(row => row.ready && row.fields.every(field => field.value.trim())))
const started = computed(() => rows.value.some(row => row.ready))
const allSelected = computed(() => available.value.length > 0 && selected.value.length === available.value.length)

watch([open, includeCopies], () => {
  if (!open.value) return
  rows.value = translationRows(props.tags, includeCopies.value)
  status.value = ''
})

function toggleAll() {
  const checked = !allSelected.value
  for (const row of available.value) row.selected = checked
}

async function run(action: 'generate' | 'save') {
  if (busy.value) return
  busy.value = true
  stop.value = false
  const queue = action === 'generate' ? pending.value : ready.value
  let completed = 0
  for (const row of queue) {
    if (stop.value) break
    status.value = `${completed} / ${queue.length}`
    row.error = ''
    try {
      if (action === 'generate') {
        const result = await suggestTagTranslation(row.request)
        for (const field of row.fields) field.value = result[field.key] || ''
        row.ready = true
      } else {
        const body = { target: row.target, ...Object.fromEntries(row.fields.map(field => [field.kind, field])) }
        const updated = await $fetch<ApiTag>(`/api/tags/${row.id}`, { method: 'PATCH', body })
        emit('saved', updated)
        row.saved = true
        row.selected = false
      }
      completed++
    } catch (error: any) {
      row.error = $ts('pages.tags.translationError')
      if (error.statusCode === 503 || error.statusCode === 403) break
    }
  }
  status.value = $ts(action === 'generate' ? 'pages.tags.generated' : 'pages.tags.savedCount', {
    count: completed, total: queue.length,
  })
  busy.value = false
}

onBeforeUnmount(() => { stop.value = true })
</script>

<style scoped>
.review { display: grid; gap: 12px; font-size: 14px; min-width: 0; }
.filters, .actions, label { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.filters { justify-content: space-between; }
.actions { justify-content: flex-end; }
.rows { max-height: 44dvh; overflow-y: auto; overscroll-behavior: contain; }
label { cursor: pointer; }
.select-all, small, label span { color: var(--site-color-muted); }
label span { margin-left: auto; }
input[type=checkbox] { width: 16px; height: 16px; flex: none; accent-color: var(--site-color-accent); }
select, input[type=text] {
  border-radius: 9px;
  padding: 7px 10px;
  border: 1px solid var(--site-color-border);
  background: var(--site-color-background);
  color: var(--site-color-text);
}
input[type=text] { width: 100%; margin-top: 6px; }
.entry { padding: 12px 8px 12px 0; border-top: 1px solid var(--site-color-border); overflow-wrap: anywhere; }
small { display: block; margin-top: 4px; }
[role=alert] { color: var(--site-color-tag-red, #c2410c); }
</style>
