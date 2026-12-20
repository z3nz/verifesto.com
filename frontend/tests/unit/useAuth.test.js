import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { htmlResponse, jsonResponse, mockFetch } from './helpers.js'

// useAuth keeps module-level state, so load a fresh copy for each test.
let useAuth
beforeEach(async () => {
  vi.resetModules()
  ;({ useAuth } = await import('../../src/composables/useAuth.js'))
})
afterEach(() => vi.unstubAllGlobals())

describe('useAuth', () => {
  it('treats a network failure as logged out, without throwing', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    const auth = useAuth()
    await expect(auth.ensureLoaded()).resolves.toBeUndefined()
    expect(auth.ready.value).toBe(true)
    expect(auth.isAuthenticated.value).toBe(false)
    expect(auth.unavailable.value).toBe(true)
  })

  it('treats a non-JSON answer (no API deployed) as logged out', async () => {
    mockFetch(async () => htmlResponse(200))
    const auth = useAuth()
    await auth.ensureLoaded()
    expect(auth.isAuthenticated.value).toBe(false)
    expect(auth.unavailable.value).toBe(true)
  })

  it('treats 401 as logged out but available', async () => {
    mockFetch(async () => jsonResponse(401, { detail: 'nope' }))
    const auth = useAuth()
    await auth.ensureLoaded()
    expect(auth.isAuthenticated.value).toBe(false)
    expect(auth.unavailable.value).toBe(false)
  })

  it('loads the user when logged in', async () => {
    mockFetch(async () => jsonResponse(200, { email: 'a@b.co' }))
    const auth = useAuth()
    await auth.ensureLoaded()
    expect(auth.user.value).toEqual({ email: 'a@b.co' })
    expect(auth.isAuthenticated.value).toBe(true)
  })

  it('checks the session only once', async () => {
    const fetch = mockFetch(async () => jsonResponse(401, {}))
    const auth = useAuth()
    await Promise.all([auth.ensureLoaded(), auth.ensureLoaded()])
    await auth.ensureLoaded()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('logout clears the user even when the API is down', async () => {
    mockFetch(async () => jsonResponse(200, { email: 'a@b.co' }))
    const auth = useAuth()
    await auth.ensureLoaded()
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    await expect(auth.logout()).resolves.toBeUndefined()
    expect(auth.isAuthenticated.value).toBe(false)
  })

  it('login failure from an unreachable API flags unavailable', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    const auth = useAuth()
    await expect(auth.login('a@b.co', 'pw')).rejects.toMatchObject({ unreachable: true })
    expect(auth.unavailable.value).toBe(true)
  })
})
