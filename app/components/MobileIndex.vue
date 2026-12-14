<template>
  <div class="site-home min-h-screen">
    <section class="site-intro" :data-public-page-edit-target="isAdmin && isEditMode ? 'home-intro' : undefined">
      <HomeIntroEditor :identity="identity" :is-admin="isAdmin" :is-edit-mode="isEditMode" @saved="emit('saved', $event)" />
      <img class="site-intro-mark" :src="identity.avatar" :alt="localizedIdentity.name" width="100" height="100">
      <h1>{{ localizedIdentity.name }}</h1>
      <StaticRichText class="site-intro-copy" :content="localizedIdentity.description" />
      <a v-if="showCorpinotSections" class="site-interactive-hover site-outline-action site-intro-subscribe" href="#newsletter">{{ $ts('common.subscribe') }}</a>
    </section>

    <FeaturedPostsGrid :is-admin="isAdmin" :is-edit-mode="isEditMode" />

    <!-- Stepped scroll content -->
    <section class="space-y-10 px-4 pb-16 animate-entrance">
      <MobileProjectsGrid v-if="showCorpinotSections" />
      <RecentPostsGrid :is-admin="isAdmin" :is-edit-mode="isEditMode" />
      <NewsletterSubscription v-if="showCorpinotSections" />

      <div v-if="showCorpinotSections">
        <NButton btn="solid-blue" :to="localizedPath('/donate', $getLocale())" class="w-full py-6" rounded="6" :label="$ts('components.mobileIndex.donateNow')" trailing="i-ph-cursor-click-duotone" />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { localizedPath } from '~/utils/presentationPosts'
import type { HomeIdentity } from '~~/shared/types/home-identity'

const { $getLocale, $ts } = useI18n()
const props = defineProps<{ identity: HomeIdentity; showCorpinotSections: boolean; isAdmin: boolean; isEditMode: boolean }>()
const emit = defineEmits<{ saved: [identity: HomeIdentity] }>()
const localizedIdentity = computed(() => props.identity[$getLocale() === 'en' ? 'en' : 'fr'])
</script>
