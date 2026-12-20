import { afterEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'
import { api } from '../../src/services/api.js'
import { htmlResponse, jsonResponse, mockFetch } from './helpers.js'

afterEach(() => vi.unstubAllGlobals())

describe('api client', () => {
  it('returns parsed JSON on success', async () => {
    mockFetch(async () => jsonResponse(200, { id: 1 }))
    await expect(api.get('/portal/me/')).resolves.toEqual({ id: 1 })
  })

  it('calls the same-origin /api base', async () => {
    const fetch = mockFetch(async () => jsonResponse(200, {}))
    await api.get('/portal/me/')
    expect(fetch.mock.calls[0][0]).toBe('/api/portal/me/')
  })

  it('marks a network failure as unreachable', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    await expect(api.get('/portal/me/')).rejects.toMatchObject({ status: 0, unreachable: true })
  })

  it('marks an HTML fallback page as unreachable', async () => {
    mockFetch(async () => htmlResponse(200))
    await expect(api.get('/portal/me/')).rejects.toMatchObject({ status: 0, unreachable: true })
  })

  it('marks a 5xx as unreachable', async () => {
    mockFetch(async () => jsonResponse(502, { message: 'bad gateway' }))
    await expect(api.get('/portal/me/')).rejects.toMatchObject({ unreachable: true })
  })

  it('keeps 4xx status and server message', async () => {
    mockFetch(async () => jsonResponse(401, { detail: 'Not logged in.' }))
    await expect(api.get('/portal/me/')).rejects.toMatchObject({
      status: 401,
      unreachable: false,
      message: 'Not logged in.',
    })
  })
})
