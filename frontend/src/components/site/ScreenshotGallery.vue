<script setup>
import { ref } from 'vue'
import ShotImage from './ShotImage.vue'

defineProps({ shots: { type: Array, required: true }, label: { type: String, default: 'Screenshots' } })

const track = ref(null)
function scrollBy(direction) {
  const el = track.value
  if (!el) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' })
}
</script>

<template>
  <section :aria-label="label" class="relative">
    <div ref="track" class="gallery-track" tabindex="0">
      <div v-for="(shot, i) in shots" :key="shot.src" class="gallery-item">
        <ShotImage :shot="shot" :eager="i < 2" />
      </div>
    </div>
    <div v-if="shots.length > 2" class="site-container hidden md:flex justify-end gap-2 mt-4">
      <button type="button" class="gallery-btn" aria-label="Previous screenshots" @click="scrollBy(-1)">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M14.25 9H3.75M3.75 9L8.25 4.5M3.75 9L8.25 13.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button type="button" class="gallery-btn" aria-label="Next screenshots" @click="scrollBy(1)">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3.75 9H14.25M14.25 9L9.75 4.5M14.25 9L9.75 13.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  </section>
</template>
