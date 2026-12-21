// Build-time content: parses src/content/projects/*.md (YAML front matter +
// markdown body) into plain data. Runs in Node only; nothing here ships to
// the browser.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'
import { parse as parseYaml } from 'yaml'
import { marked } from 'marked'
import sharp from 'sharp'

export const ROOT = new URL('..', import.meta.url).pathname
export const PROJECTS_DIR = join(ROOT, 'src/content/projects')
export const PAGES_DIR = join(ROOT, 'src/content/pages')
const PUBLIC_DIR = join(ROOT, 'public')

const REQUIRED = ['slug', 'name', 'pitch', 'description', 'status', 'stack', 'cover', 'screenshots', 'highlights']

export function splitFrontMatter(source, file = 'file') {
  const match = source.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) throw new Error(`${file}: missing front matter`)
  return { data: parseYaml(match[1]) ?? {}, body: match[2] }
}

// Splits the body on "## " headings into [{ id, title, html }].
export function sections(body) {
  return body
    .split(/^## /m)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [title, ...rest] = chunk.split('\n')
      return {
        id: title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        title: title.trim(),
        html: marked.parse(rest.join('\n').trim()),
      }
    })
}

async function withSize(image, file) {
  const path = join(PUBLIC_DIR, image.src)
  if (!existsSync(path)) {
    // Missing images fail the build so a broken gallery never ships.
    throw new Error(`${file}: image not found: public${image.src} (run \`pnpm shots\`)`)
  }
  const { width, height } = await sharp(path).metadata()
  return { kind: 'desktop', ...image, width, height }
}

export async function parseProject(source, file) {
  const { data, body } = splitFrontMatter(source, file)
  for (const key of REQUIRED) {
    if (data[key] === undefined) throw new Error(`${file}: front matter is missing "${key}"`)
  }
  if (data.slug !== basename(file, '.md')) throw new Error(`${file}: slug must match the file name`)
  const { shots, ...rest } = data // shots: instructions for `pnpm shots`, not page data
  return {
    ...rest,
    cover: await withSize(data.cover, file),
    screenshots: await Promise.all(data.screenshots.map((s) => withSize(s, file))),
    sections: sections(body),
  }
}

export function projectFiles() {
  return readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.md')).map((f) => join(PROJECTS_DIR, f))
}

export async function loadProjects() {
  const projects = await Promise.all(
    projectFiles().map((file) => parseProject(readFileSync(file, 'utf8'), file)),
  )
  return projects.filter((p) => !p.draft || process.env.SHOW_DRAFTS).sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
}

export function rawFrontMatter(file) {
  return splitFrontMatter(readFileSync(file, 'utf8'), file).data
}

// Plain pages (src/content/pages/<name>.md): front matter + one markdown body.
export function pageFiles() {
  return readdirSync(PAGES_DIR).filter((f) => f.endsWith('.md')).map((f) => join(PAGES_DIR, f))
}

export function loadPages() {
  const pages = {}
  for (const file of pageFiles()) {
    const { data, body } = splitFrontMatter(readFileSync(file, 'utf8'), file)
    pages[basename(file, '.md')] = { ...data, html: marked.parse(body) }
  }
  return pages
}
