<script setup>
import { onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'
import { useProjects } from '../composables/useProjects.js'

const router = useRouter()
const { user, logout } = useAuth()
const { projects, loading, error, fetchProjects } = useProjects()

onMounted(fetchProjects)

const greetingName = computed(() => {
  if (!user.value) return ''
  return user.value.first_name || user.value.username || 'there'
})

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

function formattedDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return ''
  }
}

async function onLogout() {
  await logout()
  router.replace({ name: 'portal-login' })
}
</script>

<template>
  <div class="min-h-screen bg-surface">
    <header class="border-b border-border bg-white/70 backdrop-blur-md">
      <div class="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <div>
          <span class="chapter-label">Verifesto Studios</span>
          <h1 class="font-display text-xl text-ink leading-tight">Client Portal</h1>
        </div>
        <button
          @click="onLogout"
          class="font-body text-sm text-ink-muted hover:text-ink transition-colors duration-200 py-2 px-3 rounded-lg hover:bg-surface-2"
        >
          Sign out
        </button>
      </div>
    </header>

    <main class="max-w-5xl mx-auto px-6 py-12">
      <section class="mb-10 animate-fade-in-up">
        <h2 class="font-display text-3xl text-ink">Welcome, {{ greetingName }}.</h2>
        <p class="font-body text-base text-ink-muted mt-2">
          Here's what we're building for you.
        </p>
      </section>

      <section v-if="loading" class="font-body text-sm text-ink-muted">
        Loading your projects…
      </section>

      <section v-else-if="error" class="font-body text-sm text-error bg-error/5 border border-error/20 rounded-xl p-4">
        {{ error }}
      </section>

      <section v-else-if="!projects.length" class="bg-white border border-border rounded-2xl p-10 text-center">
        <p class="font-display text-xl text-ink">No projects yet.</p>
        <p class="font-body text-sm text-ink-muted mt-2">
          Once we start building, your projects will appear here.
        </p>
      </section>

      <section v-else class="grid gap-5 sm:grid-cols-2">
        <button
          v-for="project in projects"
          :key="project.id"
          @click="router.push({ name: 'portal-project', params: { id: project.id } })"
          class="text-left bg-white border border-border rounded-2xl p-6 hover:border-verity/40 hover:shadow-md transition-all duration-200 group"
        >
          <div class="flex items-start justify-between gap-3 mb-3">
            <h3 class="font-display text-lg text-ink leading-tight group-hover:text-verity-deep transition-colors">
              {{ project.name }}
            </h3>
            <span
              class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-body font-medium flex-shrink-0"
              :class="statusBadgeClass(project.status)"
            >
              {{ statusLabel[project.status] || project.status }}
            </span>
          </div>
          <p v-if="project.description" class="font-body text-sm text-ink-muted leading-relaxed line-clamp-3">
            {{ project.description }}
          </p>
          <p class="font-body text-xs text-ink-muted mt-4">
            Updated {{ formattedDate(project.updated_at) }}
          </p>
        </button>
      </section>
    </main>
  </div>
</template>
