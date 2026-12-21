import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { loadProjects, projectFiles, PROJECTS_DIR, loadPages, pageFiles, PAGES_DIR } from './content.js'
import { SITE, PAGES, projectMeta } from '../src/content/site.js'

const ID = 'virtual:projects'
const RESOLVED = '\0' + ID
const PAGES_ID = 'virtual:pages'
const PAGES_RESOLVED = '\0' + PAGES_ID

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Replaces the <title> and description in the built index.html and adds
// canonical and Open Graph tags for one route.
export function htmlForRoute(template, path, meta) {
  const url = SITE.url + (path === '/' ? '/' : path)
  const image = SITE.url + (meta.image || SITE.image)
  const tags = [
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE.name)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ')
  return template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(meta.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(meta.description)}" />\n    ${tags}`)
}

export default function contentPlugin() {
  let outDir
  let isServe = false
  return {
    name: 'verifesto-content',
    configResolved(config) {
      outDir = config.build.outDir
      isServe = config.command === 'serve'
      // Drafts show in `pnpm dev` (and with SHOW_DRAFTS=1), never in a normal build.
      if (isServe) process.env.SHOW_DRAFTS ??= '1'
    },
    resolveId(id) {
      if (id === ID) return RESOLVED
      if (id === PAGES_ID) return PAGES_RESOLVED
    },
    async load(id) {
      if (id === PAGES_RESOLVED) {
        for (const file of pageFiles()) this.addWatchFile(file)
        return `export default ${JSON.stringify(loadPages())}`
      }
      if (id !== RESOLVED) return
      for (const file of projectFiles()) this.addWatchFile(file)
      return `export default ${JSON.stringify(await loadProjects())}`
    },
    configureServer(server) {
      server.watcher.add([PROJECTS_DIR, PAGES_DIR])
      server.watcher.on('all', (_event, file) => {
        const id = file.startsWith(PROJECTS_DIR) ? RESOLVED : file.startsWith(PAGES_DIR) ? PAGES_RESOLVED : null
        const mod = id && server.moduleGraph.getModuleById(id)
        if (mod) server.reloadModule(mod)
      })
    },
    async closeBundle() {
      if (isServe) return
      const dist = join(process.cwd(), outDir)
      const indexPath = join(dist, 'index.html')
      if (!existsSync(indexPath)) return
      const template = readFileSync(indexPath, 'utf8')
      const projects = await loadProjects()

      const routes = { ...PAGES }
      for (const p of projects) routes[`/portfolio/${p.slug}`] = projectMeta(p)

      for (const [path, meta] of Object.entries(routes)) {
        // /portfolio -> portfolio.html: served at /portfolio with no redirect
        const file = path === '/' ? indexPath : join(dist, `${path.slice(1)}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, htmlForRoute(template, path, meta))
      }

      const urls = Object.keys(routes).map((p) => `  <url><loc>${SITE.url}${p === '/' ? '/' : p}</loc></url>`)
      writeFileSync(
        join(dist, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      )
    },
  }
}
