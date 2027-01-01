<template>
  <article class="site-page site-about" :class="{ 'gastronomie-about': isGastronomie }" :data-public-page-edit-target="isContentEditMode ? 'about' : undefined">
    <header class="site-about-header">
      <AboutPageEditor ref="editor" :content="aboutPageContent" :is-admin="isAdmin" :is-edit-mode="isContentEditMode || isGastronomie" @saved="saveAboutPageContent" />
      <button v-if="isGastronomie && isAdmin" class="gastronomie-edit" type="button" @click="editor?.openEditor()">Modifier la page</button>
      <h1>{{ displayedContent.heading }}</h1>
      <p>{{ displayedContent.mainTitle }}</p>
    </header>

    <figure v-if="profile.aboutCover" class="site-about-cover">
      <img
        :src="profile.aboutCover"
        :alt="$ts('pages.about.coverAlt')"
      />
    </figure>

    <div class="site-about-content">
      <section class="site-about-introduction">
        <StaticRichText :content="displayedContent.intro" />
        <StaticRichText :content="displayedContent.description" />
        <p class="site-about-links">
          <NuxtLink class="site-editorial-link" :to="isGastronomie ? '/fr#recettes' : localizedPath('/posts', $getLocale())">
            {{ isGastronomie ? 'Découvrir les recettes' : $ts('pages.about.browsePosts') }}
          </NuxtLink>
          <span v-if="profile.footer.repository" aria-hidden="true">·</span>
          <a
            class="site-editorial-link"
            v-if="profile.footer.repository"
            :href="profile.footer.repository"
            target="_blank"
            rel="noopener"
          >
            {{ $ts('pages.about.openSource') }}
          </a>
        </p>
      </section>

      <section class="site-about-section">
        <h2>{{ displayedContent.openSourceHeading }}</h2>
        <StaticRichText :content="displayedContent.openSourceText" />
      </section>

      <section v-if="displayedContent.faq.length" class="site-about-section site-about-faq">
        <h2>{{ displayedContent.faqHeading }}</h2>

        <NAccordion
          type="single"
          accordion="divider"
          class="site-about-accordion"
        >
          <NAccordionItem
            v-for="item in displayedContent.faq"
            :key="item.id"
            :value="item.id"
            :label="item.question"
            :una="accordionItemUna"
            :_accordion-trigger="accordionTriggerUna"
          >
            <template #content><StaticRichText :content="item.answer" /></template>
          </NAccordionItem>
        </NAccordion>
      </section>

      <section v-if="displayedContent.contactText && !isGastronomie" class="site-about-section site-about-contact">
        <h2>{{ displayedContent.contactHeading }}</h2>
        <StaticRichText :content="displayedContent.contactText" />
      </section>
    </div>

    <NewsletterSubscription />
  </article>
</template>

<script setup lang="ts">
import profile from '#site-profile'
import { localizedPath } from '~/utils/presentationPosts'
import type { AboutPageContent, SupportedContentLocale } from '~~/shared/types/public-page-content'
import useSiteSettings from '~/composables/useSiteSettings'

const { $ts, $getLocale } = useI18n()
const config = useRuntimeConfig()
const { settings: settingsData, updateSettings } = await useSiteSettings()
const locale = computed(() => $getLocale())
const activeContentLocale = computed<SupportedContentLocale>(() => locale.value === 'fr' ? 'fr' : 'en')
const aboutPageContent = computed(() => settingsData.value?.aboutPageContent || profile.about)
const isGastronomie = computed(() => !!profile.features.recipes && settingsData.value?.blogTheme === 'gastronomie')
const editor = ref<{ openEditor: () => void }>()
const { user, loggedIn } = useUserSession()
const isAdmin = computed(() => !!(loggedIn.value && user.value?.role === 'admin'))
const siteEditMode = usePublicPageEditMode()
const isContentEditMode = computed(() => isAdmin.value && siteEditMode.value)
const legacyFaqKeys = [
  ['faqWhoLabel', 'faqWhoContent'],
  ['faqTopicsLabel', 'faqTopicsContent'],
  ['faqOpenSourceLabel', 'faqOpenSourceContent'],
  ['faqContributeLabel', 'faqContributeContent'],
  ['faqNewsletterLabel', 'faqNewsletterContent'],
] as const
const displayedContent = computed(() => {
  if (!profile.useDefaultSeo || locale.value === 'fr' || locale.value === 'en') {
    const content = aboutPageContent.value[activeContentLocale.value]
    return {
      ...content,
      intro: content.intro,
      openSourceText: content.openSourceText,
      faq: content.faq.map(item => ({
        id: item.id,
        question: item.question[activeContentLocale.value],
        answer: item.answer[activeContentLocale.value],
      })),
    }
  }

  return {
    heading: $ts('pages.about.heading'),
    mainTitle: $ts('pages.about.mainTitle'),
    intro: $ts('pages.about.intro'),
    description: $ts('pages.about.description'),
    openSourceHeading: $ts('pages.about.openSourceHeading'),
    openSourceText: $ts('pages.about.openSourceText'),
    faqHeading: $ts('pages.about.faqHeading'),
    faq: legacyFaqKeys.map(([questionKey, answerKey], index) => ({
      id: `legacy-q${index + 1}`,
      question: $ts(`pages.about.${questionKey}`),
      answer: $ts(`pages.about.${answerKey}`),
    })),
    contactHeading: $ts('pages.about.contactHeading'),
    contactText: $ts('pages.about.contactText'),
  }
})

function saveAboutPageContent(content: AboutPageContent) {
  updateSettings({ aboutPageContent: content })
}
const accordionItemUna = {
  accordionItem: 'border-[var(--site-color-border)]',
  accordionLeading: 'text-[var(--site-color-text)] hover:bg-[var(--site-color-hover-background)] hover:text-[var(--site-color-heading)]',
  accordionTrailing: 'text-[var(--site-color-muted)]',
  accordionContent: 'text-[var(--site-color-muted)]',
  accordionPanel: 'pb-4',
}
const accordionTriggerUna = {
  class: 'text-left text-[var(--site-color-text)] hover:bg-[var(--site-color-hover-background)] hover:text-[var(--site-color-heading)] focus-visible:outline-2 focus-visible:outline-[var(--site-color-focus-ring)] focus-visible:outline-offset-2',
}

const metaTitle = profile.useDefaultSeo ? $ts('pages.about.metaTitle') : `${displayedContent.value.heading} — ${profile.siteName}`
const metaDescription = profile.useDefaultSeo ? $ts('pages.about.metaDescription') : profile.description

useSeoMeta({
  title: metaTitle,
  ogTitle: metaTitle,
  description: metaDescription,
  ogDescription: metaDescription,
  ogUrl: `${config.public.siteUrl}/about`,
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${config.public.siteUrl}/about` }],
})
</script>

<style scoped>
.gastronomie-about { --site-color-heading: #191a1c; --site-color-text: #191a1c; --site-color-muted: #625f59; --site-color-border: #deddd6; --site-color-accent: #596b42; }
.gastronomie-about .site-about-header h1 { font: bold clamp(42px, 6vw, 72px)/1.1 Georgia, serif; letter-spacing: -.04em; }
.gastronomie-about .site-about-header p { font: 20px/1.5 Georgia, serif; }
.gastronomie-about .site-about-content { font: 18px/1.7 Georgia, serif; }
.gastronomie-about .site-about-content :deep(.static-rich-text p) { margin: 0 0 1em; }
.gastronomie-about .site-about-content :deep(a) { color: #596b42; text-decoration: underline; text-underline-offset: 3px; }
.gastronomie-about .site-about-section h2 { font: bold 28px/1.2 Georgia, serif; }
.gastronomie-edit { margin-bottom: 24px; padding: 8px 14px; border: 1px solid #aeb9a0; border-radius: 999px; color: #596b42; font: 14px/1.4 system-ui; cursor: pointer; }
@layer components {
  .site-about {
    padding-block: 60px 80px;
  }

  .site-about-header {
    width: min(700px, calc(100% - 32px));
    margin-inline: auto;
    text-align: center;
  }

  .site-about-header h1 {
    margin: 0;
    color: var(--site-color-heading);
    font-size: 20px;
    font-weight: 550;
    line-height: 28px;
  }

  .site-about-header p {
    max-width: 600px;
    margin: 16px auto 0;
    color: var(--site-color-text);
    font-size: 16px;
    line-height: 24px;
  }

  .site-about-cover {
    width: min(720px, calc(100% - 32px));
    margin: 80px auto 0;
    overflow: hidden;
    border-radius: var(--site-radius-cover);
    aspect-ratio: 16 / 9;
  }

  .site-about-cover img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .site-about-content {
    width: min(700px, calc(100% - 32px));
    margin: 72px auto 0;
    color: var(--site-color-text);
    font-size: 16px;
    line-height: 24px;
  }

  .site-about-content p {
    margin: 0 0 20px;
  }

  .site-about-content .site-about-links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-top: 28px;
  }

  .site-about-section {
    padding-top: 32px;
    margin-top: 40px;
    border-top: 1px solid var(--site-color-border);
  }

  .site-about-section h2 {
    margin: 0 0 16px;
    color: var(--site-color-heading);
    font-size: 18px;
    font-weight: 550;
    line-height: 25px;
  }

  .site-about-faq :deep(.accordion-item) {
    margin-bottom: 8px;
    overflow: hidden;
    border: 1px solid var(--site-color-border);
    border-radius: 12px;
  }

  .site-about-faq :deep(.accordion-item:last-child) {
    margin-bottom: 0;
  }

  .site-about-faq :deep(.accordion-trigger) {
    min-height: 48px;
    padding: 12px 16px;
    border-radius: inherit;
    font: inherit;
  }

  .site-about-faq :deep(.accordion-panel p) {
    margin: 0;
    color: var(--site-color-muted);
  }

  .site-about-faq :deep(.accordion-panel) {
    border-top-color: var(--site-color-border);
  }

  .site-about-contact {
    margin-bottom: 0;
  }

  .site-about-contact a {
    color: var(--site-color-accent);
  }

  @media (max-width: 600px) {
    .site-about {
      padding-block: 48px 56px;
    }

    .site-about-cover {
      margin-top: 48px;
      border-radius: var(--site-radius-card);
    }

    .site-about-content {
      margin-top: 48px;
    }

    .site-about-section {
      padding-top: 24px;
      margin-top: 32px;
    }

    .site-about-faq :deep(.accordion-trigger) {
      min-height: 48px;
      padding: 12px;
    }
  }
}

@layer theme-overrides {
  .site-about-faq :deep(.accordion-trigger),
  .site-about-faq :deep(.accordion-trigger-label),
  .site-about-faq :deep(.accordion-trailing) {
    color: var(--site-color-text);
  }

  .site-about-faq :deep(.accordion-trigger:hover) {
    background-color: var(--site-color-hover-background);
    color: var(--site-color-heading);
  }

  .site-about-faq :deep(.accordion-trailing) {
    transition: transform 180ms ease;
  }

  .site-about-faq :deep(.accordion-trigger[data-state='closed'] .accordion-trailing) {
    transform: rotate(180deg);
  }

  .site-about-faq :deep(.accordion-trigger[data-state='open'] .accordion-trailing) {
    transform: none;
  }
}
</style>
