import { ref, computed } from 'vue'
import { api } from '../services/api.js'

const user = ref(null)
const ready = ref(false)
let inflight = null

async function refresh() {
  try {
    user.value = await api.get('/portal/me/')
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      user.value = null
    } else {
      throw err
    }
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

  async function login(email, password) {
    const data = await api.post('/portal/login/', { email, password })
    user.value = data
    ready.value = true
    return data
  }

  async function logout() {
    try {
      await api.post('/portal/logout/')
    } finally {
      user.value = null
      ready.value = true
    }
  }

  return {
    user,
    ready,
    isAuthenticated: computed(() => !!user.value),
    ensureLoaded,
    refresh,
    login,
    logout,
  }
}
