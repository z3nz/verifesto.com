import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { loadProjects, projectFiles, sections, splitFrontMatter } from '../../build/content.js'

describe('project content', () => {
  it('splits the body into sections by ## heading', () => {
    const s = sections("## Who it's for\n\nHello *there*.\n\n## How it's built\n\nA.\n\nB.")
    expect(s.map((x) => x.id)).toEqual(['who-it-s-for', 'how-it-s-built'])
    expect(s[0].html).toContain('<em>there</em>')
  })

  it('every project file parses, with images that exist', async () => {
    process.env.SHOW_DRAFTS = '1'
    const projects = await loadProjects()
    expect(projects.length).toBe(projectFiles().length)
    for (const p of projects) {
      expect(p.screenshots.length).toBeGreaterThanOrEqual(2)
      expect(p.highlights.length).toBeGreaterThanOrEqual(3)
      expect(p.highlights.length).toBeLessThanOrEqual(5)
      expect(p.stack.length).toBeGreaterThan(0)
      expect(p.links.primary.url).toMatch(/^https:\/\//)
      for (const shot of [p.cover, ...p.screenshots]) {
        expect(shot.alt, `${p.slug} ${shot.src} needs alt text`).toBeTruthy()
        expect(shot.width).toBeGreaterThan(0)
      }
    }
  })

  it('drafts stay out of normal builds', async () => {
    delete process.env.SHOW_DRAFTS
    const published = await loadProjects()
    const drafts = projectFiles().filter((f) => splitFrontMatter(readFileSync(f, 'utf8')).data.draft)
    expect(published.length).toBe(projectFiles().length - drafts.length)
  })
})
