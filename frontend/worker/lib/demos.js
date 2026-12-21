// Shared demo helpers: R2 keys, deleting files, and the shape the portal sees.
export const DEMO_PREFIX = (id) => `demos/${id}/`
export const VIEW_TOKEN_HOURS = 2

export function isExpired(demo, now = new Date()) {
  return !demo.expires_at || demo.expires_at <= now.toISOString()
}

export function publicDemo(demo) {
  return {
    id: demo.id,
    name: demo.name,
    description: demo.description,
    cover_url: demo.cover_path ? `/api/portal/demos/${demo.id}/cover/` : null,
    expires_at: demo.expires_at,
    expired: isExpired(demo),
  }
}

// Deletes every file of one demo from R2.
export async function deleteDemoFiles(env, demoId) {
  let cursor
  do {
    const page = await env.DEMOS.list({ prefix: DEMO_PREFIX(demoId), cursor })
    if (page.objects.length) await env.DEMOS.delete(page.objects.map((o) => o.key))
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
}

const TYPES = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2',
  ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg',
  txt: 'text/plain; charset=utf-8', xml: 'application/xml', pdf: 'application/pdf', webmanifest: 'application/manifest+json',
}

export function contentType(path) {
  return TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream'
}

// A file path inside a demo: no "..", no leading slash, no backslashes.
export function safePath(path) {
  const clean = String(path || '').replace(/^\/+/, '')
  if (!clean || clean.split('/').some((seg) => seg === '..' || seg === '.' || seg === '') || clean.includes('\\')) return null
  return clean
}
