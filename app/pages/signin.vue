<template>
  <section class="site-page site-auth-page">
    <section class="site-auth-card" aria-labelledby="auth-title">
      <header class="site-auth-heading">
        <h1 id="auth-title">{{ $ts('pages.signin.heading') }}</h1>
        <span>{{ $ts('pages.signin.description') }}</span>
      </header>

      <form class="site-auth-form" @submit.prevent="onSubmit">
        <div class="site-auth-field">
          <label class="site-auth-label" for="signin-email">{{ $ts('pages.signin.emailPlaceholder') }}</label>
          <input
            id="signin-email"
            v-model="form.email"
            type="email"
            autocomplete="email"
            required
            :aria-invalid="Boolean(errors.email)"
            :aria-describedby="errors.email ? 'signin-email-error' : undefined"
            :placeholder="$ts('pages.signin.emailPlaceholder')"
          />
          <p v-if="errors.email" id="signin-email-error" class="site-auth-error">{{ errors.email }}</p>
        </div>

        <div class="site-auth-field">
          <label class="site-auth-label" for="signin-password">{{ $ts('pages.signin.passwordPlaceholder') }}</label>
          <input
            id="signin-password"
            v-model="form.password"
            type="password"
            autocomplete="current-password"
            required
            :aria-invalid="Boolean(errors.password)"
            :aria-describedby="errors.password ? 'signin-password-error' : undefined"
            :placeholder="$ts('pages.signin.passwordPlaceholder')"
          />
          <p v-if="errors.password" id="signin-password-error" class="site-auth-error">{{ errors.password }}</p>
        </div>

        <p v-if="errorMessage" class="site-auth-error site-auth-form-error" role="alert">{{ errorMessage }}</p>

        <button class="site-interactive-hover site-outline-action site-auth-submit" :disabled="isSubmitting" type="submit">
          {{ isSubmitting ? $ts('pages.signin.submitting') : $ts('pages.signin.submit') }}
        </button>
      </form>

      <p v-if="recoveryEnabled" class="site-auth-switch">
        <NuxtLink :to="localizedPath('/forgot-password', $getLocale())">{{ $getLocale() === 'fr' ? 'Mot de passe oublié ?' : 'Forgot your password?' }}</NuxtLink>
      </p>
      <p class="site-auth-switch">
        {{ $ts('pages.signin.noAccount') }}
        <NuxtLink :to="localizedPath('/signup', $getLocale())">{{ $ts('pages.signin.signUpLink') }}</NuxtLink>
      </p>
    </section>
  </section>
</template>

<script setup lang="ts">
import { localizedPath } from '~/utils/presentationPosts'

import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'

const recoveryEnabled = Boolean(useRuntimeConfig().public.passwordRecoveryOrigin)
const router = useRouter()
const { $ts, $getLocale } = useI18n()

const { fetch: refreshSession } = useUserSession()

const form = reactive({ email: '', password: '' })
const errors = reactive<{ email?: string; password?: string }>({})
const isSubmitting = ref(false)
const errorMessage = ref('')

function validate() {
  errors.email = ''
  if (!form.email) {
    errors.email = $ts('pages.signin.emailRequired')
    return false
  } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) {
    errors.email = $ts('pages.signin.emailValid')
    return false
  }
  if (!form.password) {
    errors.password = $ts('pages.signin.passwordRequired')
    return false
  }
  return true
}

async function onSubmit() {
  if (!validate()) return
  isSubmitting.value = true

  errorMessage.value = ''
  try {
    await $fetch('/api/login', {
      method: 'POST',
      body: { email: form.email, password: form.password }
    })

    // Refresh session and navigate
    await refreshSession()
    router.push(localizedPath('/', $getLocale()))
  } catch (e: any) {
    errorMessage.value = e?.data?.message || $ts('pages.signin.invalidCredentials')
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style src="~/styles/auth-page.css"></style>
