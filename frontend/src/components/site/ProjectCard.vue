<script setup>
import { RouterLink } from 'vue-router'
import ShotImage from './ShotImage.vue'
import StackChips from './StackChips.vue'

defineProps({ project: { type: Object, required: true }, eager: { type: Boolean, default: false } })
</script>

<template>
  <article class="project-card">
    <RouterLink :to="`/portfolio/${project.slug}`" class="project-card-media" tabindex="-1" aria-hidden="true">
      <ShotImage :shot="project.cover" :eager="eager" />
    </RouterLink>
    <div class="p-6 sm:p-7 flex flex-col gap-4 flex-1">
      <p class="text-xs font-semibold tracking-[0.14em] uppercase text-verity">
        {{ project.platform }} <span class="text-ink-muted" aria-hidden="true">·</span> {{ project.status }}
      </p>
      <div>
        <h2 class="font-display text-2xl sm:text-3xl font-light text-ink tracking-tight">{{ project.name }}</h2>
        <p class="mt-2 text-ink-muted leading-relaxed">{{ project.pitch }}</p>
      </div>
      <StackChips :items="project.stack" :max="4" />
      <div class="mt-auto pt-2 flex flex-wrap gap-3">
        <RouterLink :to="`/portfolio/${project.slug}`" class="btn-primary btn-sm">
          Read more<span class="sr-only"> about {{ project.name }}</span>
        </RouterLink>
        <a :href="project.links.primary.url" class="btn-secondary btn-sm" target="_blank" rel="noopener">
          Visit<span class="sr-only"> {{ project.name }}</span>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M5 3h6v6M11 3 3.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>
      </div>
    </div>
  </article>
</template>
