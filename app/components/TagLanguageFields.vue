<template>
  <div class="tag-fields">
    <div class="site-tag-language-tabs" role="group" :aria-label="$ts('pages.tags.languageTabs')">
      <button
        v-for="code in tagLanguages"
        :key="code"
        type="button"
        :aria-pressed="active === code"
        :class="{ 'is-active': active === code, missing: missing.includes(code) }"
        @click="active = code"
      >{{ languageNames[code] }}</button>
    </div>
    <NInput
      v-model="fields[`title_${active}`]"
      :placeholder="$ts('pages.tags.tagNamePlaceholder') + ' · ' + languageNames[active]"
      :aria-label="$ts('pages.tags.tagNamePlaceholder') + ' · ' + languageNames[active]"
      :disabled="busy"
      input="outline"
      class="site-tag-dialog-field"
      autofocus
    />
    <NInput
      v-model="fields[`description_${active}`]"
      :placeholder="$ts('pages.tags.descriptionPlaceholder')"
      :aria-label="$ts('pages.tags.descriptionPlaceholder')"
      :disabled="busy"
      input="outline"
      class="site-tag-dialog-field"
    />
    <div class="tag-source">
      <small>{{ $ts('pages.tags.identifier') }} <code>{{ identifier || '—' }}</code></small>
      <NButton v-if="requests.length" :loading="busy" btn="ghost-gray" size="xs" leading="i-ph-sparkle" @click="generate">
        {{ $ts('pages.tags.generateMissing') }} ({{ requests.length }})
      </NButton>
    </div>
    <small v-if="message" role="status">{{ message }}</small>
  </div>
</template>

<script setup lang="ts">
import { missingTagLanguages, tagLanguages, type TagLanguage, type TagTranslations } from '~~/shared/utils/tag-localization'
import { languageNames, suggestTagTranslation, targets, translationRequest } from '~/utils/tagTranslations'

defineProps<{ identifier: string }>()
const fields = defineModel<TagTranslations>({ required: true })
const busy = defineModel<boolean>('busy', { required: true })
const active = ref<TagLanguage>('en')
const { $ts } = useI18n()
const message = ref('')
const missing = computed(() => missingTagLanguages(fields.value))
const requests = computed(() => targets.flatMap(code => {
  const request = translationRequest(fields.value, code)
  return request ? [request] : []
}))

async function generate() {
  if (busy.value) return
  const queue = requests.value
  busy.value = true
  message.value = ''
  try {
    for (const request of queue) {
      const suggestions = await suggestTagTranslation(request)
      Object.assign(fields.value, suggestions)
    }
    active.value = queue[0]?.target || 'en'
    message.value = $ts('pages.tags.checkSuggestions')
  } catch {
    message.value = $ts('pages.tags.translationError')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.tag-fields { display: grid; gap: 10px; min-width: 0; }
.site-tag-language-tabs { flex-wrap: wrap; max-width: 100%; }
.missing::after { content: ''; display: inline-block; margin-left: 5px; width: 5px; height: 5px; background: var(--site-color-accent); border-radius: 50%; vertical-align: middle; }
.tag-source { display: flex; flex-wrap: wrap; gap: 6px; justify-content: space-between; align-items: center; }
small { color: var(--site-color-muted); overflow-wrap: anywhere; }
</style>
