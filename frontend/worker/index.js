// The verifesto-com Worker: /api/* is handled here; everything else is the
// built site, served from static assets (see wrangler.jsonc).
import { error, HttpError } from './lib/http.js'
import { submitInquiry } from './api/intake.js'

const ROUTES = {
  'POST /api/intake/submit/': submitInquiry,
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url)
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  const handler = ROUTES[`${request.method} ${path}`]
  if (!handler) {
    const known = Object.keys(ROUTES).some((r) => r.endsWith(` ${path}`))
    return known ? error(405, 'Method not allowed.') : error(404, 'Not found.')
  }
  try {
    return await handler(request, env, ctx)
  } catch (err) {
    if (err instanceof HttpError) return error(err.status, err.message, err.extra)
    console.error(`${request.method} ${url.pathname}`, err)
    return error(500, 'Something went wrong on our side.')
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return handleApi(request, env, ctx)
    return env.ASSETS.fetch(request)
  },
}
