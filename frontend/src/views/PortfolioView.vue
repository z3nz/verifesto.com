<script setup>
import SitePage from '../components/site/SitePage.vue'
import ProjectCard from '../components/site/ProjectCard.vue'
import { projects } from '../content/projects.js'
import { PAGES } from '../content/site.js'
import { usePageMeta } from '../composables/usePageMeta.js'

usePageMeta(PAGES['/portfolio'])
</script>

<template>
  <SitePage>
    <div class="site-container pt-12 sm:pt-20">
      <header class="max-w-2xl animate-fade-in-up">
        <span class="chapter-label">Portfolio</span>
        <h1 class="font-display text-4xl sm:text-5xl font-light text-ink tracking-tight leading-[1.08]">
          Work that's live and in use.
        </h1>
        <p class="mt-5 text-lg text-ink-muted leading-relaxed">
          Apps and websites we designed, built and shipped, from the first sketch to the App Store.
        </p>
      </header>

      <div class="mt-12 sm:mt-16 grid gap-8 md:grid-cols-2">
        <ProjectCard v-for="(project, i) in projects" :key="project.slug" :project="project" :eager="i < 2" />
      </div>
      <p v-if="!projects.length" class="mt-12 text-ink-muted">New work is on its way.</p>
    </div>
  </SitePage>
</template>
