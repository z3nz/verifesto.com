<script setup>
import pages from 'virtual:pages'
import SitePage from '../components/site/SitePage.vue'
import { PAGES } from '../content/site.js'
import { usePageMeta } from '../composables/usePageMeta.js'

const page = pages.privacy
usePageMeta(PAGES['/privacy'])
</script>

<template>
  <SitePage>
    <article class="site-container pt-12 sm:pt-20">
      <header class="max-w-2xl animate-fade-in-up">
        <span class="chapter-label">Verifesto Studios</span>
        <h1 class="font-display text-4xl sm:text-5xl font-light text-ink tracking-tight leading-[1.08]">{{ page.title }}</h1>
        <p class="mt-4 text-sm text-ink-muted">Last updated {{ page.updated }}</p>
      </header>
      <div class="prose-site prose-doc mt-10" v-html="page.html" />
    </article>
  </SitePage>
</template>
