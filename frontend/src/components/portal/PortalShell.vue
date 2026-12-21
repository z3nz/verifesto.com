<script setup>
// Frame for the portal's own pages (not the full-screen demo view).
import { useRouter, RouterLink } from 'vue-router'
import { useAuth } from '../../composables/useAuth.js'
import { usePortal } from '../../composables/usePortal.js'

const router = useRouter()
const { logout } = useAuth()
const { reset } = usePortal()

async function onLogout() {
  await logout()
  reset()
  router.replace({ name: 'portal-login' })
}
</script>

<template>
  <div class="min-h-screen bg-surface flex flex-col">
    <header class="border-b border-border bg-white/70 backdrop-blur-md">
      <div class="site-container flex items-center justify-between gap-4 py-4">
        <RouterLink to="/portal?all=1" class="font-display text-lg text-ink">Verifesto Studios</RouterLink>
        <nav aria-label="Account" class="flex items-center gap-1">
          <RouterLink to="/portal/password" class="site-nav-link">Change password</RouterLink>
          <button type="button" class="site-nav-link cursor-pointer" @click="onLogout">Sign out</button>
        </nav>
      </div>
    </header>
    <main id="main" class="flex-1">
      <slot />
    </main>
  </div>
</template>
