import projects from 'virtual:projects'

export { projects }

export function findProject(slug) {
  return projects.find((p) => p.slug === slug) ?? null
}

// Previous and next projects, wrapping around.
export function neighbours(slug) {
  const i = projects.findIndex((p) => p.slug === slug)
  if (i < 0 || projects.length < 2) return { prev: null, next: null }
  // With two projects, prev and next would be the same one: show it once.
  if (projects.length === 2) return { prev: null, next: projects[1 - i] }
  return {
    prev: projects[(i - 1 + projects.length) % projects.length],
    next: projects[(i + 1) % projects.length],
  }
}
