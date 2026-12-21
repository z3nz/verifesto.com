// GET /d/<token>/<path>: a demo's files, for the sandboxed frame in the
// portal. The token comes from POST /api/portal/demos/:id/open/, is tied to
// one demo and lasts two hours. The frame runs without access to
// verifesto.com, so a demo's scripts can never act as the signed-in lead.
import { sha256 } from '../lib/auth.js'
import { DEMO_PREFIX, contentType, isExpired, safePath } from '../lib/demos.js'

const HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  // no-transform: Cloudflare must not inject its analytics beacon into demos
  'Cache-Control': 'private, max-age=300, no-transform',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  // Only the portal may frame a demo
  'Content-Security-Policy': "frame-ancestors 'self'",
  // The sandboxed frame has an opaque origin, so its own fetches need this
  'Access-Control-Allow-Origin': '*',
}

function notFound(message = 'This link has expired. Go back to the portal to open the demo again.') {
  return new Response(message, { status: 404, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store, no-transform' } })
}

export async function serveDemoFile(request, env, ctx, { token, rest }) {
  const row = await env.DB.prepare(
    `SELECT d.id, d.expires_at, d.status FROM view_tokens t JOIN demos d ON d.id = t.demo_id
      WHERE t.token_hash = ? AND t.expires_at > ?`,
  ).bind(await sha256(token), new Date().toISOString()).first()
  if (!row || row.status !== 'live' || isExpired(row)) return notFound()

  const requested = rest === '' || rest.endsWith('/') ? `${rest}index.html` : rest
  const path = safePath(requested)
  if (!path) return notFound('Not found.')
  let object = await env.DEMOS.get(DEMO_PREFIX(row.id) + path)
  // "/about" -> "about/index.html" or "about.html", like a static host
  if (!object && !/\.[a-z0-9]+$/i.test(path)) {
    object = (await env.DEMOS.get(`${DEMO_PREFIX(row.id)}${path}/index.html`)) || (await env.DEMOS.get(`${DEMO_PREFIX(row.id)}${path}.html`))
    if (object) return demoResponse(request, object, 'x.html')
  }
  if (!object) return notFound('Not found.')
  return demoResponse(request, object, path)
}

function demoResponse(request, object, path) {
  const headers = { ...HEADERS, 'Content-Type': object.httpMetadata?.contentType || contentType(path), ETag: object.httpEtag }
  return new Response(request.method === 'HEAD' ? null : object.body, { headers })
}
