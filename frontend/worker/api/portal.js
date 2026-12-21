// What a lead can do in the portal (PRD section 6).
import { HttpError, json, readJson, checkOrigin } from '../lib/http.js'
import {
  verifyPassword, hashPassword, createSession, currentLead, requireLead, sha256, randomToken,
  sessionCookie, clearSessionCookie, parseCookies, SESSION_COOKIE, isoIn,
} from '../lib/auth.js'
import { publicDemo, isExpired, deleteDemoFiles, DEMO_PREFIX, VIEW_TOKEN_HOURS, contentType } from '../lib/demos.js'

const PORTAL_HEADERS = { 'X-Robots-Tag': 'noindex, nofollow' }

function profile(lead) {
  return { email: lead.email, username: lead.username, business_name: lead.business_name, chose_password: !!lead.password_changed_at }
}

async function limit(env, binding, key) {
  if (!env[binding]) return
  const { success } = await env[binding].limit({ key })
  if (!success) throw new HttpError(429, 'Too many attempts. Please wait a minute and try again.')
}

// POST /api/portal/login/ { login, password } (login: email or username; "email" also accepted)
export async function login(request, env) {
  checkOrigin(request, env)
  await limit(env, 'LOGIN_LIMITER', request.headers.get('cf-connecting-ip') || 'unknown')
  const body = await readJson(request)
  const login = String(body?.login ?? body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password || '')
  await limit(env, 'LOGIN_LIMITER', `login:${login}`)

  const lead = login && (await env.DB.prepare('SELECT * FROM leads WHERE email = ?1 OR username = ?1').bind(login).first())
  // Check a password even when there's no such account, so timing doesn't tell.
  const ok = await verifyPassword(password, lead?.password_hash || 'pbkdf2-sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')
  if (!lead || !ok) throw new HttpError(401, "That sign-in and password don't match. Check the message we sent you, or reply to it for help.")

  const token = await createSession(env, lead.id)
  await env.DB.prepare("INSERT INTO visits (lead_id, kind) VALUES (?, 'login')").bind(lead.id).run()
  return json(profile(lead), 200, { ...PORTAL_HEADERS, 'Set-Cookie': sessionCookie(token) })
}

// POST /api/portal/logout/
export async function logout(request, env) {
  checkOrigin(request, env)
  const token = parseCookies(request)[SESSION_COOKIE]
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run()
  return json(null, 204, { ...PORTAL_HEADERS, 'Set-Cookie': clearSessionCookie() })
}

// GET /api/portal/me/
export async function me(request, env) {
  const lead = await currentLead(request, env)
  if (!lead) return json({ detail: 'Please sign in.' }, 401, PORTAL_HEADERS)
  return json(profile(lead), 200, PORTAL_HEADERS)
}

// POST /api/portal/password/ { current_password, new_password }
export async function changePassword(request, env) {
  checkOrigin(request, env)
  const lead = await requireLead(request, env)
  await limit(env, 'LOGIN_LIMITER', `password:${lead.id}`)
  const body = await readJson(request)
  const row = await env.DB.prepare('SELECT password_hash FROM leads WHERE id = ?').bind(lead.id).first()
  if (!(await verifyPassword(String(body?.current_password || ''), row.password_hash))) {
    throw new HttpError(400, 'Your current password is not right.', { errors: { current_password: 'Not right.' } })
  }
  const next = String(body?.new_password || '')
  if (next.length < 10) throw new HttpError(400, 'Please use at least 10 characters.', { errors: { new_password: 'At least 10 characters.' } })
  if (next.length > 200) throw new HttpError(400, 'Please use at most 200 characters.', { errors: { new_password: 'At most 200 characters.' } })
  await env.DB.batch([
    env.DB.prepare('UPDATE leads SET password_hash = ?, password_changed_at = ? WHERE id = ?').bind(await hashPassword(next), new Date().toISOString(), lead.id),
    // Sign out everywhere else
    env.DB.prepare('DELETE FROM sessions WHERE lead_id = ? AND token_hash != ?').bind(lead.id, lead.token_hash),
  ])
  return json(null, 204, PORTAL_HEADERS)
}

async function liveDemos(env, leadId) {
  const { results } = await env.DB.prepare(
    "SELECT * FROM demos WHERE lead_id = ? AND status = 'live' ORDER BY sort_order, created_at",
  ).bind(leadId).all()
  return results
}

async function ownDemo(env, lead, id) {
  const demo = await env.DB.prepare("SELECT * FROM demos WHERE id = ? AND lead_id = ? AND status = 'live'").bind(id, lead.id).first()
  if (!demo) throw new HttpError(404, 'Not found.')
  return demo
}

// GET /api/portal/demos/
export async function listDemos(request, env) {
  const lead = await requireLead(request, env)
  return json({ business_name: lead.business_name, demos: (await liveDemos(env, lead.id)).map(publicDemo) }, 200, PORTAL_HEADERS)
}

// GET /api/portal/demos/:id/cover/
export async function demoCover(request, env, ctx, { id }) {
  const lead = await requireLead(request, env)
  const demo = await ownDemo(env, lead, id)
  const object = demo.cover_path && (await env.DEMOS.get(DEMO_PREFIX(demo.id) + demo.cover_path))
  if (!object) throw new HttpError(404, 'Not found.')
  return new Response(object.body, {
    headers: { 'Content-Type': contentType(demo.cover_path), 'Cache-Control': 'private, max-age=3600, no-transform', ...PORTAL_HEADERS },
  })
}

// POST /api/portal/demos/:id/open/ -> a short-lived link for the demo frame
export async function openDemo(request, env, ctx, { id }) {
  checkOrigin(request, env)
  const lead = await requireLead(request, env)
  const demo = await ownDemo(env, lead, id)
  if (isExpired(demo)) return json({ ...publicDemo(demo), view_url: null }, 200, PORTAL_HEADERS)

  const token = randomToken(24)
  await env.DB.batch([
    env.DB.prepare('INSERT INTO view_tokens (token_hash, demo_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), demo.id, isoIn(VIEW_TOKEN_HOURS * 3600)),
    env.DB.prepare("INSERT INTO visits (lead_id, demo_id, kind) VALUES (?, ?, 'view')").bind(lead.id, demo.id),
    env.DB.prepare('DELETE FROM view_tokens WHERE expires_at < ?').bind(new Date().toISOString()),
  ])
  return json({ ...publicDemo(demo), view_url: `/d/${token}/` }, 200, PORTAL_HEADERS)
}

// POST /api/portal/remove/ { scope: 'demo', demo_id } | { scope: 'all' }
export async function remove(request, env) {
  checkOrigin(request, env)
  const lead = await requireLead(request, env)
  const body = await readJson(request)

  if (body?.scope === 'demo') {
    const demo = await ownDemo(env, lead, String(body.demo_id || ''))
    await deleteDemoFiles(env, demo.id)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM view_tokens WHERE demo_id = ?').bind(demo.id),
      env.DB.prepare('DELETE FROM demos WHERE id = ?').bind(demo.id),
    ])
    return json({ removed: 'demo', remaining: (await liveDemos(env, lead.id)).length }, 200, PORTAL_HEADERS)
  }

  if (body?.scope === 'all') {
    const { results } = await env.DB.prepare('SELECT id FROM demos WHERE lead_id = ?').bind(lead.id).all()
    for (const d of results) await deleteDemoFiles(env, d.id)
    await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO do_not_contact (business_name, email, facebook, ref, reason)
         VALUES (?, ?, NULLIF(?, ''), ?, 'removed their demos in the portal')`,
      ).bind(lead.business_name, lead.email, lead.facebook, lead.ref),
      env.DB.prepare('DELETE FROM visits WHERE lead_id = ?').bind(lead.id),
      env.DB.prepare('DELETE FROM sessions WHERE lead_id = ?').bind(lead.id),
      env.DB.prepare('DELETE FROM view_tokens WHERE demo_id IN (SELECT id FROM demos WHERE lead_id = ?)').bind(lead.id),
      env.DB.prepare('DELETE FROM demos WHERE lead_id = ?').bind(lead.id),
      env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(lead.id),
    ])
    return json({ removed: 'all' }, 200, { ...PORTAL_HEADERS, 'Set-Cookie': clearSessionCookie() })
  }

  throw new HttpError(400, 'Say what to remove.')
}
