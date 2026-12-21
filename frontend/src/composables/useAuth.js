import { ref, computed } from 'vue'
import { api } from '../services/api.js'

const user = ref(null)
const ready = ref(false)
// True when the last check could not reach the API at all (as opposed to a
// clean "not logged in"), so the portal can say so instead of failing silently.
const unavailable = ref(false)
let inflight = null

// Never throws: any failure to check the session means "logged out".
async function refresh() {
  try {
    user.value = await api.get('/portal/me/')
    unavailable.value = false
  } catch (err) {
    user.value = null
    unavailable.value = !(err?.status === 401 || err?.status === 403)
  } finally {
    ready.value = true
  }
}

export function useAuth() {
  async function ensureLoaded() {
    if (ready.value) return
    if (!inflight) inflight = refresh().finally(() => { inflight = null })
    return inflight
  }

  // login: an email address, or a username for leads we reached on Facebook
  async function login(login, password) {
    try {
      const data = await api.post('/portal/login/', { login, password })
      user.value = data
      unavailable.value = false
      return data
    } catch (err) {
      if (err?.unreachable) unavailable.value = true
      throw err
    } finally {
      ready.value = true
    }
  }

  async function logout() {
    try {
      await api.post('/portal/logout/')
    } catch {
      // Logged out locally either way.
    } finally {
      user.value = null
      ready.value = true
    }
  }

  return {
    user,
    ready,
    unavailable,
    isAuthenticated: computed(() => !!user.value),
    ensureLoaded,
    refresh,
    login,
    logout,
  }
}
