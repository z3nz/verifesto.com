<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import RemoveDialog from '../components/portal/RemoveDialog.vue'
import { usePortal, replyLink } from '../composables/usePortal.js'
import { useAuth } from '../composables/useAuth.js'
import { usePageMeta } from '../composables/usePageMeta.js'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { businessName, demos, load, open, remove } = usePortal()
const { user } = useAuth()

const business = computed(() => businessName.value || user.value?.business_name || '')
const current = ref(null)
const state = ref('loading') // loading | ready | expired | missing | error
const errorText = ref('')

usePageMeta(() => ({ title: `${current.value?.name || 'Concept'} · Verifesto Studios`, description: 'A concept by Verifesto Studios.' }))

async function show(id) {
  state.value = 'loading'
  try {
    await load()
    const demo = await open(id)
    current.value = demo
    state.value = demo.view_url ? 'ready' : 'expired'
  } catch (err) {
    current.value = null
    if (err.status === 404) state.value = 'missing'
    else {
      state.value = 'error'
      errorText.value = err.message
    }
  }
}
watch(() => props.id, show, { immediate: true })

function switchTo(event) {
  router.push({ name: 'portal-demo', params: { id: event.target.value } })
}

const removing = ref(false)
const removeBusy = ref(false)
const removeError = ref('')
async function onRemove(scope) {
  removeBusy.value = true
  removeError.value = ''
  try {
    if (scope === 'all') {
      await remove('all')
      return router.replace({ name: 'portal-removed' })
    }
    const { remaining } = await remove('demo', props.id)
    removing.value = false
    router.replace(remaining ? { name: 'portal-dashboard', query: { all: '1' } } : { name: 'portal-removed', query: { kept: '1' } })
  } catch (err) {
    removeError.value = err.message
  } finally {
    removeBusy.value = false
  }
}
</script>

<template>
  <div class="demo-viewer">
    <header class="demo-bar">
      <div class="flex items-center gap-3 min-w-0">
        <RouterLink :to="{ name: 'portal-dashboard', query: { all: '1' } }" class="demo-bar-icon" aria-label="All concepts">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><rect x="2" y="2" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="10.5" y="2" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="10.5" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="10.5" y="10.5" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.5"/></svg>
        </RouterLink>
        <p class="demo-bar-title">
          <span class="hidden sm:inline">A concept by Verifesto Studios for </span><span class="sm:hidden">Concept for </span><strong>{{ business }}</strong>
        </p>
        <div v-if="demos.length > 1" class="demo-bar-switch">
          <select :value="id" aria-label="Concept" @change="switchTo">
            <option v-for="d in demos" :key="d.id" :value="d.id">{{ d.name }}{{ d.expired ? ' (expired)' : '' }}</option>
          </select>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <a :href="replyLink(business)" class="demo-bar-reply">Reply<span class="hidden sm:inline"> to Adam</span></a>
        <button type="button" class="demo-bar-remove" @click="removing = true">Remove<span class="hidden md:inline"> this demo</span></button>
      </div>
    </header>

    <main id="main" class="demo-stage">
      <iframe
        v-if="state === 'ready'"
        :key="current.view_url"
        :src="current.view_url"
        :title="`${current.name}, a concept for ${business}`"
        class="demo-frame"
        sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
        referrerpolicy="no-referrer"
      />
      <div v-else class="demo-message">
        <p v-if="state === 'loading'" role="status" class="text-ink-muted">Opening…</p>
        <template v-else-if="state === 'expired'">
          <h1 class="font-display text-3xl text-ink">This demo has expired.</h1>
          <p class="mt-3 text-ink-muted">Reply to see it again, and we'll turn it back on.</p>
          <a :href="replyLink(business)" class="btn-primary mt-6">Reply to Adam</a>
        </template>
        <template v-else-if="state === 'missing'">
          <h1 class="font-display text-3xl text-ink">We couldn't find that concept.</h1>
          <RouterLink :to="{ name: 'portal-dashboard', query: { all: '1' } }" class="btn-primary mt-6">See your concepts</RouterLink>
        </template>
        <template v-else>
          <h1 class="font-display text-3xl text-ink">Something went wrong.</h1>
          <p class="mt-3 text-ink-muted">{{ errorText }}</p>
        </template>
      </div>
    </main>

    <RemoveDialog
      :open="removing"
      :demo-name="current?.name || ''"
      :business-name="business"
      :busy="removeBusy"
      :error="removeError"
      @close="removing = false"
      @confirm="onRemove"
    />
  </div>
</template>
