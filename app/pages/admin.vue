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
  </section>
</template>

<script setup lang="ts">
import { localizedPath } from '~/utils/presentationPosts'

definePageMeta({ middleware: 'admin-access' })

const { $getLocale } = useI18n()
const isFrench = computed(() => $getLocale() === 'fr')
const adminLabel = computed(() => isFrench.value ? 'Administration' : 'Admin')
const introLabel = computed(() => isFrench.value
  ? 'Gérez les contenus éditoriaux existants.'
  : 'Manage existing editorial content.')
const postsLabel = computed(() => isFrench.value ? 'Articles' : 'Posts')
const postsDescription = computed(() => isFrench.value
  ? 'Consulter et gérer les articles.'
  : 'Browse and manage posts.')
const tagsLabel = computed(() => isFrench.value ? 'Tags' : 'Tags')
const tagsDescription = computed(() => isFrench.value
  ? 'Consulter et gérer les tags.'
  : 'Browse and manage tags.')

useSeoMeta({ title: `${adminLabel.value} — Corpinot` })
</script>
