import { vi } from 'vitest'

export function jsonResponse(status, body) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

export function htmlResponse(status = 200) {
  return new Response('<!DOCTYPE html><html><body><div id="app"></div></body></html>', {
    status,
    headers: { 'content-type': 'text/html' },
  })
}

export function mockFetch(impl) {
  const fn = vi.fn(impl)
  vi.stubGlobal('fetch', fn)
  return fn
}
