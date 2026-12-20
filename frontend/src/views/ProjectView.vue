<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import SitePage from '../components/site/SitePage.vue'
import ScreenshotGallery from '../components/site/ScreenshotGallery.vue'
import StackChips from '../components/site/StackChips.vue'
import { findProject, neighbours } from '../content/projects.js'
import { projectMeta } from '../content/site.js'
import { usePageMeta } from '../composables/usePageMeta.js'

const props = defineProps({ slug: { type: String, required: true } })

// The router only lets known slugs through.
const project = computed(() => findProject(props.slug))
const around = computed(() => neighbours(props.slug))
const intro = computed(() => project.value.sections[0])
const rest = computed(() => project.value.sections.slice(1))

usePageMeta(() => project.value && projectMeta(project.value))
</script>

<template>
  <SitePage>
    <article v-if="project" :key="project.slug">
      <div class="site-container pt-8 sm:pt-12">
        <RouterLink to="/portfolio" class="back-link">
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M14.25 9H3.75M3.75 9L8.25 4.5M3.75 9L8.25 13.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Portfolio
        </RouterLink>

        <header class="mt-8 max-w-3xl animate-fade-in-up">
          <span class="chapter-label">{{ project.platform }} · {{ project.status }}</span>
          <h1 class="font-display text-5xl sm:text-6xl font-light text-ink tracking-tight leading-[1.02]">{{ project.name }}</h1>
          <p class="mt-5 text-xl text-ink-muted leading-relaxed">{{ project.pitch }}</p>
          <div class="mt-8 flex flex-wrap gap-3">
            <a :href="project.links.primary.url" class="btn-primary" target="_blank" rel="noopener">
              {{ project.links.primary.label }}
              <svg width="16" height="16" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M5 3h6v6M11 3 3.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </a>
            <a v-if="project.links.site" :href="project.links.site.url" class="btn-secondary" target="_blank" rel="noopener">
              {{ project.links.site.label }}
            </a>
          </div>
        </header>
      </div>

      <div class="mt-14 sm:mt-20">
        <ScreenshotGallery :shots="project.screenshots" :label="`${project.name} screenshots`" />
      </div>

      <div class="site-container mt-16 sm:mt-24 grid gap-16 sm:gap-20">
        <section v-if="intro" class="project-section">
          <h2 class="project-section-title">{{ intro.title }}</h2>
          <div class="prose-site" v-html="intro.html" />
        </section>

        <section class="project-section">
          <h2 class="project-section-title">What we built</h2>
          <ol class="grid gap-x-10 gap-y-9 sm:grid-cols-2">
            <li v-for="(h, i) in project.highlights" :key="h.title" class="highlight">
              <span class="highlight-num" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
              <h3 class="font-display text-xl text-ink">{{ h.title }}</h3>
              <p class="mt-2 text-ink-muted leading-relaxed">{{ h.text }}</p>
            </li>
          </ol>
        </section>

        <section v-for="s in rest" :key="s.id" class="project-section">
          <h2 class="project-section-title">{{ s.title }}</h2>
          <div>
            <div class="prose-site" v-html="s.html" />
            <div v-if="s.id === 'how-it-s-built'" class="mt-8"><StackChips :items="project.stack" /></div>
          </div>
        </section>
      </div>

      <nav v-if="around.next" aria-label="More projects" class="site-container mt-20 grid gap-4 sm:grid-cols-2">
        <RouterLink v-if="around.prev" :to="`/portfolio/${around.prev.slug}`" class="neighbour-link">
          <span class="text-xs uppercase tracking-[0.14em] text-ink-muted">Previous</span>
          <span class="font-display text-2xl text-ink">{{ around.prev.name }}</span>
        </RouterLink>
        <RouterLink :to="`/portfolio/${around.next.slug}`" class="neighbour-link sm:text-right sm:col-start-2">
          <span class="text-xs uppercase tracking-[0.14em] text-ink-muted">Next</span>
          <span class="font-display text-2xl text-ink">{{ around.next.name }}</span>
        </RouterLink>
      </nav>

      <aside class="site-container mt-20">
        <div class="cta-panel">
          <div class="cta-rule" aria-hidden="true" />
          <h2 class="font-display text-3xl sm:text-4xl font-light text-white tracking-tight">Have something in mind?</h2>
          <p class="mt-4 text-white/75 max-w-md mx-auto leading-relaxed">Tell us the story of what you want to build. We read every one.</p>
          <RouterLink to="/" class="cta-btn mt-8">
            Start a project
            <svg class="cta-btn-arrow" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10H16M16 10L11 5M16 10L11 15" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </RouterLink>
        </div>
      </aside>
    </article>
  </SitePage>
</template>
