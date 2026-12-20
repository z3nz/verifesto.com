import { describe, expect, it, vi } from 'vitest'

async function load(slugs) {
  vi.resetModules()
  vi.doMock('virtual:projects', () => ({ default: slugs.map((slug) => ({ slug, name: slug })) }))
  return import('../../src/content/projects.js')
}

describe('neighbours', () => {
  it('shows nothing with one project', async () => {
    const { neighbours } = await load(['a'])
    expect(neighbours('a')).toEqual({ prev: null, next: null })
  })
  it('shows the other project once with two', async () => {
    const { neighbours } = await load(['a', 'b'])
    expect(neighbours('a')).toEqual({ prev: null, next: { slug: 'b', name: 'b' } })
    expect(neighbours('b').next.slug).toBe('a')
  })
  it('wraps around with three or more', async () => {
    const { neighbours } = await load(['a', 'b', 'c'])
    expect(neighbours('a').prev.slug).toBe('c')
    expect(neighbours('c').next.slug).toBe('a')
  })
})
