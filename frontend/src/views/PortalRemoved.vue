<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { usePageMeta } from '../composables/usePageMeta.js'

usePageMeta({ title: 'Removed · Verifesto Studios', description: 'Your demo has been removed.' })
// ?kept=1: they removed their only concept but kept the account
const route = useRoute()
const kept = computed(() => route.query.kept === '1')
</script>

<template>
  <div class="min-h-screen bg-surface flex items-center justify-center px-6 py-12">
    <div class="max-w-md text-center animate-fade-in-up">
      <span class="chapter-label">Verifesto Studios</span>
      <h1 class="font-display text-4xl font-light text-ink tracking-tight">Removed.</h1>
      <p v-if="kept" class="mt-4 text-ink-muted leading-relaxed">That concept is gone. Thanks for taking a look.</p>
      <p v-else class="mt-4 text-ink-muted leading-relaxed">
        We've removed everything we made for you, and your sign-in. We won't contact you again. Thanks for taking a look.
      </p>
    </div>
  </div>
</template>
