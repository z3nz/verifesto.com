// The verifesto-com Worker. Requests for /api/* and /d/* (demo files) run
// here; everything else is the built site, served from static assets (see
// run_worker_first in wrangler.jsonc).
import { error, HttpError } from './lib/http.js'
import { submitInquiry } from './api/intake.js'
import * as portal from './api/portal.js'
import * as admin from './api/admin.js'
import { serveDemoFile } from './api/demo-files.js'

// [method, pattern, handler]. ":name" matches one segment, a trailing "*"
// matches the rest of the path (as params.rest).
const ROUTES = [
  ['POST', '/api/intake/submit/', submitInquiry],

  ['POST', '/api/portal/login/', portal.login],
  ['POST', '/api/portal/logout/', portal.logout],
  ['GET', '/api/portal/me/', portal.me],
  ['POST', '/api/portal/password/', portal.changePassword],
  ['GET', '/api/portal/demos/', portal.listDemos],
  ['GET', '/api/portal/demos/:id/cover/', portal.demoCover],
  ['POST', '/api/portal/demos/:id/open/', portal.openDemo],
  ['POST', '/api/portal/remove/', portal.remove],

  ['GET', '/api/admin/leads/', admin.listLeads],
  ['POST', '/api/admin/leads/', admin.createLead],
  ['DELETE', '/api/admin/leads/:id/', admin.deleteLead],
  ['POST', '/api/admin/leads/:id/password/', admin.resetPassword],
  ['POST', '/api/admin/leads/:id/demos/', admin.createDemo],
  ['DELETE', '/api/admin/demos/:id/files/', admin.clearDemoFiles],
  ['PUT', '/api/admin/demos/:id/files/*', admin.putDemoFile],
  ['PATCH', '/api/admin/demos/:id/', admin.updateDemo],
  ['POST', '/api/admin/demos/:id/publish/', admin.publishDemo],
  ['POST', '/api/admin/demos/:id/extend/', admin.extendDemo],
  ['DELETE', '/api/admin/demos/:id/', admin.deleteDemo],
  ['GET', '/api/admin/visits/', admin.listVisits],
  ['GET', '/api/admin/inquiries/', admin.listInquiries],
  ['GET', '/api/admin/do-not-contact/', admin.listDoNotContact],
  ['POST', '/api/admin/do-not-contact/', admin.addDoNotContact],

  ['GET', '/d/:token/*', serveDemoFile],
  ['HEAD', '/d/:token/*', serveDemoFile],
]

export function match(pattern, path) {
  const p = pattern.split('/')
  const s = path.split('/')
  const params = {}
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '*') {
      params.rest = s.slice(i).map(decodeURIComponent).join('/')
      return params
    }
    if (i >= s.length) return null
    if (p[i].startsWith(':')) {
      if (!s[i]) return null
      params[p[i].slice(1)] = decodeURIComponent(s[i])
    } else if (p[i] !== s[i]) return null
  }
  return p.length === s.length ? params : null
}

export async function handle(request, env, ctx) {
  const url = new URL(request.url)
  let path = url.pathname
  // API paths are matched with a trailing slash; demo files are left alone.
  if (path.startsWith('/api/') && !path.endsWith('/') && !path.includes('/files/')) path += '/'
  // /d/<token> -> /d/<token>/ so the demo's relative links work
  if (/^\/d\/[^/]+$/.test(path)) return Response.redirect(`${url.origin}${path}/`, 301)

  let allowedHere = false
  for (const [method, pattern, handler] of ROUTES) {
    const params = match(pattern, path)
    if (!params) continue
    allowedHere = true
    if (method !== request.method) continue
    try {
      return await handler(request, env, ctx, params)
    } catch (err) {
      if (err instanceof HttpError) return error(err.status, err.message, err.extra)
      console.error(`${request.method} ${url.pathname}`, err)
      return error(500, 'Something went wrong on our side.')
    }
  }
  return allowedHere ? error(405, 'Method not allowed.') : error(404, 'Not found.')
}

// Kept for the intake tests
export const handleApi = handle

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api' || pathname.startsWith('/api/') || pathname.startsWith('/d/')) return handle(request, env, ctx)
    return env.ASSETS.fetch(request)
  },
}
