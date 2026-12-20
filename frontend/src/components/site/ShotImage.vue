<script setup>
// A screenshot, framed as a phone or a browser window.
defineProps({
  shot: { type: Object, required: true },
  eager: { type: Boolean, default: false },
})
</script>

<template>
  <figure :class="shot.kind === 'phone' ? 'shot-phone' : 'shot-desktop'">
    <div v-if="shot.kind !== 'phone'" class="shot-desktop-bar" aria-hidden="true"><span /><span /><span /></div>
    <img
      :src="shot.src"
      :alt="shot.alt"
      :width="shot.width"
      :height="shot.height"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
    />
  </figure>
</template>
