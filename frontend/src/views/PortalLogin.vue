<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'
import { usePageMeta } from '../composables/usePageMeta.js'

const router = useRouter()
const route = useRoute()
const { login, unavailable } = useAuth()

usePageMeta({ title: 'Client Portal · Verifesto Studios', description: 'Sign in to see the concepts Verifesto Studios made for you.' })

const email = ref('')
const password = ref('')
const error = ref(null)
const submitting = ref(false)

async function onSubmit() {
  if (submitting.value) return
  submitting.value = true
  error.value = null
  try {
    await login(email.value.trim(), password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/portal'
    router.replace(redirect)
  } catch (err) {
    error.value = err.message || 'Sign-in failed. Please try again.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-surface flex items-center justify-center px-6 py-12">
    <div class="w-full max-w-md">
      <header class="text-center mb-10 animate-fade-in-up">
        <span class="chapter-label">Verifesto Studios</span>
        <h1 class="font-display text-3xl text-ink leading-tight">Client Portal</h1>
        <p class="font-body text-sm text-ink-muted mt-3">Sign in with the details from our message to see what we made for you.</p>
      </header>

      <div
        v-if="unavailable"
        class="mb-5 text-sm px-4 py-3 rounded-xl font-body leading-relaxed bg-surface-2 border border-border text-ink"
        role="status"
      >
        The client portal is temporarily unavailable. Please try again a little later, or email
        <a href="mailto:adam@verifesto.com" class="text-verity hover:text-verity-deep underline">adam@verifesto.com</a>
        and we'll help.
      </div>

      <form
        @submit.prevent="onSubmit"
        class="bg-white border border-border rounded-2xl p-8 shadow-sm space-y-5"
        novalidate
      >
        <div class="form-group">
          <label for="email" class="form-label">Email or username</label>
          <input
            id="email"
            v-model="email"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            required
            class="form-input"
            :class="{ 'form-input-error': error }"
            placeholder="you@example.com"
            aria-describedby="login-hint"
          />
          <p id="login-hint" class="mt-1.5 text-xs text-ink-muted">Use the email or username from our message.</p>
        </div>

        <div class="form-group">
          <label for="password" class="form-label">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            class="form-input"
            :class="{ 'form-input-error': error }"
            placeholder="••••••••"
          />
        </div>

        <p v-if="error" class="form-error" role="alert">
          <svg class="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM12 21a9 9 0 110-18 9 9 0 010 18z" />
          </svg>
          <span>{{ error }}</span>
        </p>

        <button type="submit" class="btn-primary w-full" :disabled="submitting">
          <span v-if="submitting">Signing in…</span>
          <span v-else>Sign in</span>
        </button>
      </form>

      <p class="text-center text-xs text-ink-muted mt-6 font-body">
        Trouble signing in? Email
        <a href="mailto:adam@verifesto.com" class="text-verity hover:text-verity-deep">adam@verifesto.com</a>.
      </p>
    </div>
  </div>
</template>
