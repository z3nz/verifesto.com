<script setup>
defineProps({ items: { type: Array, required: true }, max: { type: Number, default: Infinity } })
</script>

<template>
  <ul class="flex flex-wrap gap-1.5" aria-label="Built with">
    <li v-for="item in items.slice(0, max)" :key="item" class="stack-chip">{{ item }}</li>
  </ul>
</template>
