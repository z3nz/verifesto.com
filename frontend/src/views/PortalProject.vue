<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'
import { useProjects } from '../composables/useProjects.js'

const props = defineProps({ id: { type: [String, Number], required: true } })

const router = useRouter()
const { logout } = useAuth()
const { project, loading, error, fetchProject } = useProjects()

const frameContainer = ref(null)
const isFullscreen = ref(false)

onMounted(() => fetchProject(props.id))
watch(() => props.id, (id) => fetchProject(id))

const statusLabel = {
  active: 'Active',
  in_review: 'In Review',
  paused: 'Paused',
  complete: 'Complete',
}

function statusBadgeClass(status) {
  switch (status) {
    case 'active':   return 'bg-verity/10 text-verity'
    case 'in_review': return 'bg-gold/10 text-gold'
    case 'paused':   return 'bg-ink-muted/10 text-ink-muted'
    case 'complete': return 'bg-success/10 text-success'
    default:         return 'bg-border text-ink-muted'
  }
}

async function toggleFullscreen() {
  if (!frameContainer.value) return
  if (!document.fullscreenElement) {
    await frameContainer.value.requestFullscreen?.()
    isFullscreen.value = true
  } else {
    await document.exitFullscreen?.()
    isFullscreen.value = false
  }
}

document.addEventListener('fullscreenchange', () => {
  isFullscreen.value = !!document.fullscreenElement
})

async function onLogout() {
  await logout()
  router.replace({ name: 'portal-login' })
}
</script>

<template>
  <div class="min-h-screen bg-surface flex flex-col">
    <header class="border-b border-border bg-white/70 backdrop-blur-md flex-shrink-0">
      <div class="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <div class="flex items-center gap-4 min-w-0">
          <button
            @click="router.push({ name: 'portal-dashboard' })"
            class="flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink transition-colors py-1 flex-shrink-0"
            aria-label="Back to dashboard"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M11 17l-5-5m0 0l5-5m-5 5h12" />
            </svg>
            <span class="font-body">Dashboard</span>
          </button>
          <div class="min-w-0 flex items-center gap-3">
            <h1 class="font-display text-lg text-ink leading-tight truncate">
              {{ project?.name || 'Project' }}
            </h1>
            <span
              v-if="project"
              class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-body font-medium flex-shrink-0"
              :class="statusBadgeClass(project.status)"
            >
              {{ statusLabel[project.status] || project.status }}
            </span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="project"
            @click="toggleFullscreen"
            class="font-body text-sm text-ink-muted hover:text-ink transition-colors duration-200 py-2 px-3 rounded-lg hover:bg-surface-2"
            :title="isFullscreen ? 'Exit fullscreen' : 'Open fullscreen'"
          >
            {{ isFullscreen ? 'Exit fullscreen' : 'Fullscreen' }}
          </button>
          <button
            @click="onLogout"
            class="font-body text-sm text-ink-muted hover:text-ink transition-colors duration-200 py-2 px-3 rounded-lg hover:bg-surface-2"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>

    <main class="flex-1 max-w-7xl w-full mx-auto px-6 py-6">
      <div v-if="loading" class="font-body text-sm text-ink-muted">Loading project…</div>

      <div v-else-if="error" class="font-body text-sm text-error bg-error/5 border border-error/20 rounded-xl p-4">
        {{ error }}
      </div>

      <div v-else-if="!project" class="font-body text-sm text-ink-muted">Project not found.</div>

      <div v-else class="space-y-5 h-full flex flex-col">
        <p v-if="project.description" class="font-body text-sm text-ink-muted leading-relaxed max-w-3xl">
          {{ project.description }}
        </p>

        <div
          ref="frameContainer"
          class="flex-1 bg-white border border-border rounded-2xl overflow-hidden relative min-h-[60vh]"
        >
          <iframe
            :src="project.demo_url"
            :title="project.name"
            class="w-full h-full block"
            style="min-height: 60vh"
            allow="autoplay; clipboard-read; clipboard-write; fullscreen"
          />
        </div>
      </div>
    </main>
  </div>
</template>
