import { describe, expect, it } from 'vitest'
import { generatePassword, hashPassword, verifyPassword, randomId, parseCookies, sessionCookie, sameSecret } from '../../worker/lib/auth.js'
import { safePath, isExpired, contentType } from '../../worker/lib/demos.js'
import { WORDS } from '../../worker/lib/words.js'
import { match } from '../../worker/index.js'

describe('passwords', () => {
  it('are four words from the EFF list', () => {
    const pw = generatePassword()
    const parts = pw.split('-')
    expect(parts).toHaveLength(4)
    for (const w of parts) expect(WORDS).toContain(w)
    expect(new Set(Array.from({ length: 50 }, generatePassword)).size).toBe(50)
  })
  it('hash and verify, with a salt each time', async () => {
    const a = await hashPassword('acorn-latch-mango-rift')
    const b = await hashPassword('acorn-latch-mango-rift')
    expect(a).not.toBe(b)
    expect(a).toMatch(/^pbkdf2-sha256\$100000\$/)
    expect(await verifyPassword('acorn-latch-mango-rift', a)).toBe(true)
    expect(await verifyPassword('acorn-latch-mango-riff', a)).toBe(false)
    expect(await verifyPassword('x', 'garbage')).toBe(false)
  })
  it('compares admin tokens exactly', async () => {
    expect(await sameSecret('abc', 'abc')).toBe(true)
    expect(await sameSecret('abc', 'abd')).toBe(false)
  })
})

describe('ids and cookies', () => {
  it('makes unguessable ids without look-alike characters', () => {
    const id = randomId()
    expect(id).toMatch(/^[a-hjkmnp-z2-9]{12}$/)
  })
  it('sets a session cookie scripts cannot read', () => {
    expect(sessionCookie('t')).toBe('vs_session=t; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000')
    expect(parseCookies(new Request('https://x', { headers: { cookie: 'a=1; vs_session=abc%3D' } }))).toEqual({ a: '1', vs_session: 'abc=' })
  })
})

describe('demo files', () => {
  it('only accept paths inside the demo', () => {
    expect(safePath('index.html')).toBe('index.html')
    expect(safePath('/about/index.html')).toBe('about/index.html')
    for (const bad of ['', '../x', 'a/../../b', 'a//b', './x', 'a\\b']) expect(safePath(bad)).toBeNull()
  })
  it('know when a demo has expired', () => {
    expect(isExpired({ expires_at: null })).toBe(true)
    expect(isExpired({ expires_at: '2000-01-01T00:00:00Z' })).toBe(true)
    expect(isExpired({ expires_at: '2999-01-01T00:00:00Z' })).toBe(false)
  })
  it('serve the right content types', () => {
    expect(contentType('a/b/style.CSS')).toBe('text/css; charset=utf-8')
    expect(contentType('x.unknown')).toBe('application/octet-stream')
  })
})

describe('router', () => {
  it('matches params and the rest of the path', () => {
    expect(match('/api/portal/demos/:id/open/', '/api/portal/demos/abc/open/')).toEqual({ id: 'abc' })
    expect(match('/d/:token/*', '/d/tok/about/index.html')).toEqual({ token: 'tok', rest: 'about/index.html' })
    expect(match('/d/:token/*', '/d/tok/')).toEqual({ token: 'tok', rest: '' })
    expect(match('/api/portal/me/', '/api/portal/me/extra/')).toBeNull()
    expect(match('/api/portal/demos/:id/open/', '/api/portal/demos//open/')).toBeNull()
  })
})
