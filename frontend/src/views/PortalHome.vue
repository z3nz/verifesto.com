<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import PortalShell from '../components/portal/PortalShell.vue'
import RemoveDialog from '../components/portal/RemoveDialog.vue'
import { usePortal, replyLink } from '../composables/usePortal.js'
import { useAuth } from '../composables/useAuth.js'
import { usePageMeta } from '../composables/usePageMeta.js'

const route = useRoute()
const router = useRouter()
const { businessName, demos, loading, error, load, remove } = usePortal()
const { user } = useAuth()

usePageMeta({ title: 'Your concepts · Verifesto Studios', description: 'Concepts by Verifesto Studios.' })

const live = computed(() => demos.value.filter((d) => !d.expired))
const business = computed(() => businessName.value || user.value?.business_name || '')

onMounted(async () => {
  await load(true)
  // One concept: go straight to it (unless they came back here on purpose)
  if (demos.value.length === 1 && live.value.length === 1 && route.query.all !== '1') {
    router.replace({ name: 'portal-demo', params: { id: demos.value[0].id } })
  }
})

const removing = ref(false)
const removeBusy = ref(false)
const removeError = ref('')
async function onRemove() {
  removeBusy.value = true
  removeError.value = ''
  try {
    await remove('all')
    router.replace({ name: 'portal-removed' })
  } catch (err) {
    removeError.value = err.message
  } finally {
    removeBusy.value = false
  }
}
</script>

<template>
  <PortalShell>
    <div class="site-container pt-10 sm:pt-16 pb-20">
      <header class="max-w-2xl animate-fade-in-up">
        <span class="chapter-label">For {{ business }}</span>
        <h1 class="font-display text-4xl sm:text-5xl font-light text-ink tracking-tight leading-[1.08]">
          {{ demos.length > 1 ? 'Your concepts' : 'Your concept' }}
        </h1>
        <p class="mt-4 text-lg text-ink-muted leading-relaxed">
          We designed {{ demos.length > 1 ? `${demos.length} ideas` : 'an idea' }} for a new website for {{ business }}.
          {{ demos.length > 1 ? 'Open one to see it full screen, and switch between them at the top.' : 'Open it to see it full screen.' }}
        </p>
      </header>

      <p v-if="loading && !demos.length" class="mt-12 text-ink-muted" role="status">Loading…</p>
      <div v-else-if="error" class="mt-12 text-sm text-error bg-error/5 border border-error/20 rounded-xl p-4" role="alert">{{ error }}</div>
      <p v-else-if="!demos.length" class="mt-12 text-ink-muted">
        There's nothing here at the moment. <a :href="replyLink(business)" class="text-verity underline">Email Adam</a> if you expected to see something.
      </p>

      <ul v-else class="mt-10 sm:mt-14 grid gap-8 md:grid-cols-2">
        <li v-for="d in demos" :key="d.id" class="project-card">
          <RouterLink :to="{ name: 'portal-demo', params: { id: d.id } }" class="project-card-media" tabindex="-1" aria-hidden="true">
            <figure class="shot-desktop">
              <div class="shot-desktop-bar" aria-hidden="true"><span /><span /><span /></div>
              <img v-if="d.cover_url" :src="d.cover_url" alt="" loading="lazy" :class="{ 'opacity-50 grayscale': d.expired }" />
            </figure>
          </RouterLink>
          <div class="p-6 sm:p-7 flex flex-col gap-3 flex-1">
            <p v-if="d.expired" class="text-xs font-semibold tracking-[0.14em] uppercase text-ink-muted">Expired</p>
            <h2 class="font-display text-2xl text-ink">{{ d.name }}</h2>
            <p v-if="d.description" class="text-ink-muted leading-relaxed">{{ d.description }}</p>
            <p v-if="d.expired" class="text-sm text-ink-muted">This demo has expired. <a :href="replyLink(business)" class="text-verity underline">Reply</a> to see it again.</p>
            <div class="mt-auto pt-2">
              <RouterLink v-if="!d.expired" :to="{ name: 'portal-demo', params: { id: d.id } }" class="btn-primary btn-sm" :aria-label="`View ${d.name}`">
                View concept
              </RouterLink>
            </div>
          </div>
        </li>
      </ul>

      <section class="mt-14 max-w-2xl text-sm text-ink-muted leading-relaxed space-y-3">
        <p>
          These are concepts by Verifesto Studios, made from {{ business }}'s public information to show what a new site could look like.
          They aren't affiliated with or endorsed by {{ business }}.
        </p>
        <p class="flex flex-wrap gap-x-5 gap-y-2">
          <a :href="replyLink(business)" class="text-verity underline">Reply to Adam</a>
          <button v-if="demos.length" type="button" class="underline cursor-pointer" @click="removing = true">Remove everything</button>
        </p>
      </section>
    </div>

    <RemoveDialog :open="removing" :business-name="business" :busy="removeBusy" :error="removeError" @close="removing = false" @confirm="onRemove" />
  </PortalShell>
</template>
