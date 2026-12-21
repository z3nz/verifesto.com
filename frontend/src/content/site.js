// Page titles and descriptions, shared by the app (usePageMeta) and the build
// (static HTML per route, so link previews work without JavaScript).
export const SITE = {
  name: 'Verifesto Studios',
  url: 'https://verifesto.com',
  image: '/og/verifesto.png',
}

export const PAGES = {
  '/': {
    title: 'Verifesto Studios',
    description: 'Verifesto Studios builds websites and apps for small businesses and bold ideas. Tell us your story.',
  },
  '/privacy': {
    title: 'Privacy · Verifesto Studios',
    description: 'What Verifesto Studios collects through verifesto.com, why, and how to have it deleted.',
  },
  '/portfolio': {
    title: 'Portfolio · Verifesto Studios',
    description: 'Apps and websites built by Verifesto Studios, live and in use today.',
  },
}

export function projectMeta(project) {
  return {
    title: `${project.name} · Verifesto Studios`,
    description: project.description,
    image: `/og/${project.slug}.png`,
  }
}
