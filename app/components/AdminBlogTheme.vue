<template>
  <form @submit.prevent="save">
    <fieldset :disabled="saving">
      <legend class="text-xl font-semibold">
        {{ fr ? 'Apparence du blog' : 'Blog appearance' }}
      </legend>
      <div class="choices">
        <label v-for="theme in themes" :key="theme.id">
          <input
            v-model="choice"
            type="radio"
            name="blog-theme"
            :value="theme.id"
            @change="message = ''"
          />
          <span :class="theme.id">{{ theme.title }}</span>
        </label>
      </div>
      <button
        class="site-outline-action"
        :disabled="choice === current || saving"
      >
        {{ fr ? 'Enregistrer' : 'Save' }}
      </button>
      <span role="status">{{ message }}</span>
    </fieldset>
  </form>
</template>

<script setup lang="ts">
import profile from '#site-profile'
import { resolveBlogTheme } from '~~/shared/blog-theme'
import useSiteSettings from '~/composables/useSiteSettings'

const { $getLocale } = useI18n()
const fr = computed(() => $getLocale() !== 'en')
const themes = computed(() => [
  { id: 'corpinot', title: 'Corpinot' },
  { id: 'gastronomie', title: fr.value ? 'Gastronomie' : 'Food journal' },
])
const { settings, updateSettings } = await useSiteSettings()
const current = computed(() =>
  resolveBlogTheme(profile.id, settings.value.blogTheme),
)
const choice = ref(current.value)
const saving = ref(false)
const message = ref('')

async function save() {
  saving.value = true
  try {
    const blogTheme = choice.value
    await $fetch('/api/admin/site-settings', {
      method: 'PUT',
      body: { blogTheme },
    })
    updateSettings({ blogTheme })
    message.value = fr.value ? 'Thème enregistré' : 'Theme saved'
  } catch {
    message.value = fr.value
      ? 'Échec de l’enregistrement'
      : 'Could not save theme'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin: 1rem 0;
}
label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  cursor: pointer;
}
label span {
  padding: 1rem;
  border: 1px solid;
  border-radius: 0.5rem;
}
.gastronomie {
  background: #f9f4e8;
  color: #414e35;
  font:
    1.5rem Georgia,
    serif;
}
.corpinot {
  font-weight: 700;
  font-size: 1.35rem;
}
</style>
