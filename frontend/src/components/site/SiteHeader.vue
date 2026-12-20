<script setup>
import { RouterLink } from 'vue-router'
</script>

<template>
  <header class="site-header">
    <div class="site-container flex items-center justify-between gap-4 py-4">
      <RouterLink to="/" class="font-display text-lg text-ink tracking-tight whitespace-nowrap hover:text-verity-deep transition-colors">
        Verifesto <span class="hidden min-[400px]:inline">Studios</span>
      </RouterLink>
      <nav aria-label="Main" class="flex items-center gap-1 sm:gap-2">
        <RouterLink to="/portfolio" class="site-nav-link">Portfolio</RouterLink>
        <RouterLink to="/" class="site-nav-cta">Start a project</RouterLink>
      </nav>
    </div>
  </header>
</template>
