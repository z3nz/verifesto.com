import { ref } from 'vue'
import { api } from '../services/api.js'

export function useProjects() {
  const projects = ref([])
  const project = ref(null)
  const loading = ref(false)
  const error = ref(null)

  async function fetchProjects() {
    loading.value = true
    error.value = null
    try {
      projects.value = await api.get('/portal/projects/')
    } catch (err) {
      error.value = err.message
      projects.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchProject(id) {
    loading.value = true
    error.value = null
    project.value = null
    try {
      project.value = await api.get(`/portal/projects/${id}/`)
    } catch (err) {
      error.value = err.message
    } finally {
      loading.value = false
    }
  }

  return { projects, project, loading, error, fetchProjects, fetchProject }
}
