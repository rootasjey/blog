<template>
  <section class="site-page site-auth-page">
    <section class="site-auth-card" aria-labelledby="reset-title">
      <header class="site-auth-heading">
        <h1 id="reset-title">{{ fr ? 'Choisissez un nouveau mot de passe' : 'Choose a new password' }}</h1>
      </header>
      <p v-if="done" role="status">{{ fr ? 'Mot de passe modifié. Vous pouvez vous reconnecter.' : 'Password changed. You can sign in again.' }}</p>
      <form v-else-if="token" class="site-auth-form" @submit.prevent="submit">
        <div class="site-auth-field">
          <label class="site-auth-label" for="reset-password">{{ fr ? 'Nouveau mot de passe (8 caractères minimum)' : 'New password (at least 8 characters)' }}</label>
          <input id="reset-password" v-model="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required />
        </div>
        <div class="site-auth-field">
          <label class="site-auth-label" for="reset-confirm">{{ fr ? 'Confirmer le mot de passe' : 'Confirm password' }}</label>
          <input id="reset-confirm" v-model="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required />
        </div>
        <p v-if="error" class="site-auth-error" role="alert">{{ error }}</p>
        <button class="site-outline-action site-auth-submit" type="submit" :disabled="busy">{{ fr ? 'Enregistrer mon mot de passe' : 'Save new password' }}</button>
      </form>
      <p v-else-if="ready" role="status">{{ fr ? 'Ce lien est absent ou invalide.' : 'The reset link is missing or invalid.' }}</p>
      <p class="site-auth-switch">
        <NuxtLink v-if="!done" :to="localizedPath('/forgot-password', $getLocale())">{{ fr ? 'Demander un nouveau lien' : 'Request another link' }}</NuxtLink>
        <NuxtLink v-else :to="localizedPath('/signin', $getLocale())">{{ fr ? 'Se connecter' : 'Sign in' }}</NuxtLink>
      </p>
    </section>
  </section>
</template>

<script setup lang="ts">
import { localizedPath } from '~/utils/presentationPosts'

if (!useRuntimeConfig().public.passwordRecoveryOrigin) throw createError({ statusCode: 404 })
useResponseHeader('Cache-Control').value = 'no-store'
useResponseHeader('Referrer-Policy').value = 'no-referrer'
useHead({ meta: [{ name: 'referrer', content: 'no-referrer' }, { name: 'robots', content: 'noindex' }] })
const { $getLocale } = useI18n()
const fr = computed(() => $getLocale() === 'fr')
const token = ref('')
const ready = ref(false)
const password = ref('')
const confirm = ref('')
const busy = ref(false)
const done = ref(false)
const error = ref('')

onMounted(() => {
  const value = new URLSearchParams(location.hash.slice(1)).get('token') ?? ''
  if (/^[a-f0-9]{64}$/.test(value)) token.value = value
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search)
  ready.value = true
})

async function submit() {
  if (busy.value) return
  error.value = ''
  if (password.value !== confirm.value) {
    error.value = fr.value ? 'Les mots de passe ne correspondent pas.' : 'The passwords do not match.'
    return
  }
  busy.value = true
  try {
    await $fetch('/api/password-recovery/complete', { method: 'POST', body: { token: token.value, password: password.value } })
    done.value = true
    token.value = ''
    password.value = ''
    confirm.value = ''
  } catch (failure: any) {
    error.value = failure?.status === 400
      ? (fr.value ? 'Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien.' : 'This link has expired or was already used. Request a new link.')
      : (fr.value ? 'Impossible de modifier le mot de passe. Réessayez plus tard.' : 'Could not change your password. Try again later.')
  } finally {
    busy.value = false
  }
}
</script>
