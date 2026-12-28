<template>
  <section class="site-page site-auth-page">
    <section class="site-auth-card" aria-labelledby="recovery-title">
      <header class="site-auth-heading">
        <h1 id="recovery-title">{{ fr ? 'Mot de passe oublié ?' : 'Forgot your password?' }}</h1>
        <span>{{ fr ? 'Saisissez l’adresse e-mail de votre compte.' : 'Enter the email address associated with your account.' }}</span>
      </header>
      <p v-if="sent" role="status">{{ fr ? 'Si cette adresse est associée à un compte, vous recevrez un lien. Pensez à vérifier les courriers indésirables.' : 'If that email belongs to an account, you’ll receive a reset link. Check your spam folder too.' }}</p>
      <form v-else class="site-auth-form" @submit.prevent="submit">
        <div class="site-auth-field">
          <label class="site-auth-label" for="recovery-email">{{ fr ? 'Adresse e-mail' : 'Email address' }}</label>
          <input id="recovery-email" v-model="email" type="email" autocomplete="email" maxlength="254" required />
        </div>
        <p v-if="failed" class="site-auth-error" role="alert">{{ fr ? 'Envoi indisponible. Réessayez plus tard.' : 'Email delivery is unavailable. Try again later.' }}</p>
        <button class="site-outline-action site-auth-submit" type="submit" :disabled="busy">{{ fr ? 'Envoyer le lien' : 'Send reset link' }}</button>
      </form>
      <p class="site-auth-switch"><NuxtLink :to="localizedPath('/signin', $getLocale())">{{ fr ? 'Revenir à la connexion' : 'Back to sign in' }}</NuxtLink></p>
    </section>
  </section>
</template>

<script setup lang="ts">
import { localizedPath } from '~/utils/presentationPosts'

if (!useRuntimeConfig().public.passwordRecoveryOrigin) throw createError({ statusCode: 404 })
const { $getLocale } = useI18n()
const fr = computed(() => $getLocale() === 'fr')
const email = ref('')
const sent = ref(false)
const failed = ref(false)
const busy = ref(false)

async function submit() {
  if (busy.value) return
  busy.value = true
  failed.value = false
  try {
    await $fetch('/api/password-recovery/request', { method: 'POST', body: { email: email.value } })
    sent.value = true
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
</script>
