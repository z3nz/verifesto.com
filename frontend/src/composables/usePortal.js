import { ref } from 'vue'
import { api } from '../services/api.js'
import { useAuth } from './useAuth.js'

export const ADAM_EMAIL = 'adam@verifesto.com'

export function replyLink(businessName) {
  const subject = businessName ? `About the concept for ${businessName}` : 'About my concept'
  return `mailto:${ADAM_EMAIL}?subject=${encodeURIComponent(subject)}`
}

// The signed-in lead's demos. Shared, so switching concepts doesn't refetch.
const businessName = ref('')
const demos = ref([])
const loaded = ref(false)

export function usePortal() {
  const loading = ref(false)
  const error = ref('')

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    error.value = ''
    try {
      const data = await api.get('/portal/demos/')
      businessName.value = data.business_name
      demos.value = data.demos
      loaded.value = true
    } catch (err) {
      error.value = err.message
    } finally {
      loading.value = false
    }
  }

  // -> { ...demo, view_url } (view_url is null when the demo has expired)
  function open(id) {
    return api.post(`/portal/demos/${id}/open/`, {})
  }

  async function remove(scope, demoId) {
    const result = await api.post('/portal/remove/', scope === 'all' ? { scope } : { scope, demo_id: demoId })
    if (scope === 'all') {
      reset()
      await useAuth().refresh() // the server ended the session: signed out here too
    }
    else demos.value = demos.value.filter((d) => d.id !== demoId)
    return result
  }

  function reset() {
    businessName.value = ''
    demos.value = []
    loaded.value = false
  }

  return { businessName, demos, loaded, loading, error, load, open, remove, reset }
}
