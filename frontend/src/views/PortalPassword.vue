<script setup>
import { ref } from 'vue'
import PortalShell from '../components/portal/PortalShell.vue'
import { api } from '../services/api.js'
import { useAuth } from '../composables/useAuth.js'
import { usePageMeta } from '../composables/usePageMeta.js'

usePageMeta({ title: 'Change password · Verifesto Studios', description: 'Change your portal password.' })
const { refresh } = useAuth()
const current = ref('')
const next = ref('')
const again = ref('')
const error = ref('')
const done = ref(false)
const busy = ref(false)

async function onSubmit() {
  error.value = ''
  if (next.value.length < 10) return (error.value = 'Please use at least 10 characters.')
  if (next.value !== again.value) return (error.value = "The two new passwords don't match.")
  busy.value = true
  try {
    await api.post('/portal/password/', { current_password: current.value, new_password: next.value })
    done.value = true
    current.value = next.value = again.value = ''
    await refresh()
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <PortalShell>
    <div class="site-container pt-10 sm:pt-16 pb-20">
      <div class="max-w-md">
        <span class="chapter-label">Your account</span>
        <h1 class="font-display text-4xl font-light text-ink tracking-tight">Change password</h1>
        <p v-if="done" class="mt-6 text-success" role="status">Done. Use your new password next time you sign in.</p>
        <form class="mt-8 bg-white border border-border rounded-2xl p-6 sm:p-8 space-y-5" novalidate @submit.prevent="onSubmit">
          <div class="form-group">
            <label for="current" class="form-label">Current password</label>
            <input id="current" v-model="current" type="password" autocomplete="current-password" class="form-input" required />
          </div>
          <div class="form-group">
            <label for="new" class="form-label">New password</label>
            <input id="new" v-model="next" type="password" autocomplete="new-password" class="form-input" minlength="10" required aria-describedby="new-hint" />
            <p id="new-hint" class="mt-1.5 text-xs text-ink-muted">At least 10 characters.</p>
          </div>
          <div class="form-group">
            <label for="again" class="form-label">New password again</label>
            <input id="again" v-model="again" type="password" autocomplete="new-password" class="form-input" required />
          </div>
          <p v-if="error" class="form-error" role="alert">{{ error }}</p>
          <button type="submit" class="btn-primary w-full" :disabled="busy">{{ busy ? 'Saving…' : 'Save new password' }}</button>
        </form>
      </div>
    </div>
  </PortalShell>
</template>
