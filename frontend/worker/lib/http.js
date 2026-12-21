// Small helpers for JSON responses. Every API response is kept out of search
// engines and caches.
const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  // no-transform: Cloudflare must not add anything (e.g. its analytics beacon)
  'Cache-Control': 'no-store, no-transform',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
}

export function json(data, status = 200, headers = {}) {
  return new Response(data === null ? null : JSON.stringify(data), {
    status,
    headers: { ...BASE_HEADERS, ...headers },
  })
}

export function error(status, detail, extra = {}) {
  return json({ detail, ...extra }, status)
}

export class HttpError extends Error {
  constructor(status, detail, extra = {}) {
    super(detail)
    this.status = status
    this.extra = extra
  }
}

export async function readJson(request, maxBytes = 64 * 1024) {
  const type = request.headers.get('content-type') || ''
  if (!type.includes('application/json')) throw new HttpError(415, 'Send JSON.')
  const text = await request.text()
  if (text.length > maxBytes) throw new HttpError(413, 'That is too long.')
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(400, 'That is not valid JSON.')
  }
}

// Blocks cross-site form posts: a browser always sends Origin on a POST.
export function checkOrigin(request, env) {
  const origin = request.headers.get('origin')
  if (!origin) return
  const allowed = new Set([new URL(request.url).origin, ...(env.EXTRA_ORIGINS || '').split(',').filter(Boolean)])
  if (!allowed.has(origin)) throw new HttpError(403, 'Not allowed from this site.')
}
