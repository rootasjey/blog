<template>
  <section class="site-page site-admin-home" aria-labelledby="admin-heading">
    <header class="site-admin-home-header">
      <h1 id="admin-heading" class="site-admin-heading">{{ adminLabel }}</h1>
      <p>{{ introLabel }}</p>
    </header>

    <nav class="site-admin-home-nav" :aria-label="adminLabel">
      <NuxtLink
        :to="localizedPath('/posts', $getLocale())"
        class="site-admin-home-link"
      >
        <span class="i-ph-article site-admin-home-icon" aria-hidden="true" />
        <span class="site-admin-home-copy">
          <span class="site-admin-home-title">{{ postsLabel }}</span>
          <span class="site-admin-home-description">{{ postsDescription }}</span>
        </span>
        <span class="i-ph-arrow-up-right site-admin-home-arrow" aria-hidden="true" />
      </NuxtLink>

      <NuxtLink
        :to="localizedPath('/tags', $getLocale())"
        class="site-admin-home-link"
      >
        <span class="i-ph-hash site-admin-home-icon" aria-hidden="true" />
        <span class="site-admin-home-copy">
          <span class="site-admin-home-title">{{ tagsLabel }}</span>
          <span class="site-admin-home-description">{{ tagsDescription }}</span>
        </span>
        <span class="i-ph-arrow-up-right site-admin-home-arrow" aria-hidden="true" />
      </NuxtLink>
    </nav>

    <AdminBlogTheme v-if="profile.features.recipes" />
    <AdminDomainSetup />
  </section>
</template>

<script setup lang="ts">
import profile from '#site-profile'
import { localizedPath } from '~/utils/presentationPosts'

definePageMeta({ middleware: 'admin-access' })

const { $ts, $getLocale } = useI18n()
const adminLabel = computed(() => $ts('pages.admin.heading'))
const introLabel = computed(() => $ts('pages.admin.description'))
const postsLabel = computed(() => $ts('pages.admin.posts'))
const postsDescription = computed(() => $ts('pages.admin.postsDescription'))
const tagsLabel = computed(() => $ts('pages.admin.tags'))
const tagsDescription = computed(() => $ts('pages.admin.tagsDescription'))

useSeoMeta({ title: computed(() => `${adminLabel.value} — ${profile.siteName}`) })
</script>
