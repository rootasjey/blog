<template>
  <article class="contact-page" :class="{ 'gastronomie-contact': isGastronomie }">
    <AboutPageEditor ref="editor" :content="content" :is-admin="isAdmin" :is-edit-mode="isAdmin" contact-only @saved="saveContent" />
    <header>
      <button v-if="isAdmin" class="contact-edit" type="button" @click="editor?.openEditor()">{{ locale === 'fr' ? 'Modifier le contact' : 'Edit contact' }}</button>
      <h1>{{ current.contactHeading || 'Contact' }}</h1>
    </header>
    <div class="contact-content">
      <StaticRichText v-if="hasContact" :content="current.contactText" />
      <p v-else>{{ locale === 'fr' ? 'Les coordonnées seront bientôt disponibles.' : 'Contact details will be available soon.' }}</p>
    </div>
  </article>
</template>

<script setup lang="ts">
import profile from '#site-profile'
import type { AboutPageContent, SupportedContentLocale } from '~~/shared/types/public-page-content'
import { staticRichTextToPlainText } from '~~/shared/types/static-rich-text'
import useSiteSettings from '~/composables/useSiteSettings'

const { settings, updateSettings } = await useSiteSettings()
const { user, loggedIn } = useUserSession()
const { $getLocale } = useI18n()
const locale = computed<SupportedContentLocale>(() => $getLocale() === 'fr' ? 'fr' : 'en')
const content = computed(() => settings.value?.aboutPageContent || profile.about)
const current = computed(() => content.value[locale.value])
const hasContact = computed(() => !!staticRichTextToPlainText(current.value.contactText))
const isAdmin = computed(() => !!(loggedIn.value && user.value?.role === 'admin'))
const isGastronomie = computed(() => !!profile.features.recipes && settings.value?.blogTheme === 'gastronomie')
const editor = ref<{ openEditor: () => void }>()
function saveContent(value: AboutPageContent) { updateSettings({ aboutPageContent: value }) }
useSeoMeta({ title: () => `${current.value.contactHeading || 'Contact'} — ${profile.siteName}` })
</script>

<style scoped>
.contact-page { width: min(700px, 90%); min-height: 48vh; margin: auto; padding: 70px 0 100px; color: var(--site-color-text, #191a1c); }
header { text-align: center; }
h1 { margin: 0; font: 550 20px/1.4 system-ui; }
.contact-content { margin: 48px auto 0; max-width: 60ch; font: 16px/1.6 system-ui; overflow-wrap: anywhere; }
.contact-content :deep(a) { color: var(--site-color-accent, #596b42); text-decoration: underline; text-underline-offset: 3px; }
.gastronomie-contact { color: #191a1c; min-height: 40vh; }
.gastronomie-contact h1 { font: bold clamp(42px, 6vw, 72px)/1.1 Georgia, serif; letter-spacing: -.04em; }
.gastronomie-contact .contact-content { max-width: 38ch; text-align: center; font: 18px/1.7 Georgia, serif; }
.gastronomie-contact .contact-content :deep(a) { color: #596b42; }
.contact-edit { margin-bottom: 24px; padding: 8px 14px; border: 1px solid #aeb9a0; border-radius: 999px; color: #596b42; font: 14px/1.4 system-ui; cursor: pointer; }
@media (max-width: 600px) { .contact-page { padding: 50px 0 70px; } .contact-content { margin-top: 32px; } }
</style>
