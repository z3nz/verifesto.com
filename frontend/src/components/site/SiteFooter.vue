<script setup>
import { RouterLink } from 'vue-router'
const year = new Date().getFullYear()
</script>

<template>
  <footer class="border-t border-border mt-24">
    <div class="site-container py-10 flex flex-col sm:flex-row gap-6 sm:items-center sm:justify-between text-sm text-ink-muted">
      <p>© {{ year }} Verifesto Studios</p>
      <nav aria-label="Footer" class="flex flex-wrap gap-x-6 gap-y-2">
        <RouterLink to="/portfolio" class="hover:text-ink">Portfolio</RouterLink>
        <RouterLink to="/" class="hover:text-ink">Start a project</RouterLink>
        <RouterLink to="/portal/login" class="hover:text-ink">Client portal</RouterLink>
        <RouterLink to="/privacy" class="hover:text-ink">Privacy</RouterLink>
        <a href="mailto:adam@verifesto.com" class="hover:text-ink">adam@verifesto.com</a>
      </nav>
    </div>
  </footer>
</template>
