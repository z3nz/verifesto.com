// The admin API, for `pnpm lead` and Paloma. Every call needs
// "Authorization: Bearer <ADMIN_TOKEN>"; the token lives outside the repo.
import { HttpError, json, readJson } from '../lib/http.js'
import { requireAdmin, generatePassword, hashPassword, randomId } from '../lib/auth.js'
import { DEMO_PREFIX, deleteDemoFiles, contentType, safePath } from '../lib/demos.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DAY = 86400 * 1000
const MAX_FILE_BYTES = 25 * 1024 * 1024

function since(url, defaultHours = 24) {
  const s = url.searchParams.get('since')
  if (s && !Number.isNaN(Date.parse(s))) return new Date(s).toISOString()
  return new Date(Date.now() - defaultHours * 3600 * 1000).toISOString()
}

async function lead(env, id) {
  const row = await env.DB.prepare('SELECT * FROM leads WHERE id = ?').bind(Number(id)).first()
  if (!row) throw new HttpError(404, 'No such lead.')
  return row
}

async function demo(env, id) {
  const row = await env.DB.prepare('SELECT * FROM demos WHERE id = ?').bind(id).first()
  if (!row) throw new HttpError(404, 'No such demo.')
  return row
}

function leadOut({ password_hash, ...rest }) {
  return rest
}

// GET /api/admin/leads/[?ref=<paloma slug>]
export async function listLeads(request, env) {
  await requireAdmin(request, env)
  const ref = new URL(request.url).searchParams.get('ref')
  const { results: leads } = ref
    ? await env.DB.prepare('SELECT * FROM leads WHERE ref = ?').bind(ref).all()
    : await env.DB.prepare('SELECT * FROM leads ORDER BY created_at DESC').all()
  const { results: demos } = await env.DB.prepare('SELECT id, lead_id, name, status, expires_at FROM demos ORDER BY sort_order').all()
  const { results: last } = await env.DB.prepare("SELECT lead_id, MAX(at) AS last_visit FROM visits GROUP BY lead_id").all()
  const lastBy = Object.fromEntries(last.map((r) => [r.lead_id, r.last_visit]))
  return json(leads.map((l) => ({ ...leadOut(l), last_visit: lastBy[l.id] || null, demos: demos.filter((d) => d.lead_id === l.id) })))
}

const USERNAME_RE = /^[a-z0-9][a-z0-9-]{2,62}$/
const clean = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)

// The do-not-contact entry matching any of these, or null.
export async function findDoNotContact(env, { email, facebook, ref }) {
  return env.DB.prepare(
    `SELECT * FROM do_not_contact
      WHERE (?1 IS NOT NULL AND email = ?1) OR (?2 IS NOT NULL AND facebook = ?2) OR (?3 IS NOT NULL AND ref = ?3)`,
  ).bind(email, facebook, ref).first()
}

// POST /api/admin/leads/ { business_name, email?, username?, ref?, facebook?, email_source, town }
// Needs an email or, for leads reached on Facebook, a username.
// -> { lead, password } (the only time the password is shown)
export async function createLead(request, env) {
  await requireAdmin(request, env)
  const body = await readJson(request)
  const business_name = String(body?.business_name || '').trim()
  const email = clean(body?.email)?.toLowerCase() ?? null
  const username = clean(body?.username)?.toLowerCase() ?? null
  const ref = clean(body?.ref)
  const facebook = clean(body?.facebook)
  if (!business_name) throw new HttpError(400, 'business_name is required.')
  if (!email && !username) throw new HttpError(400, 'An email or a username is required.')
  if (email && !EMAIL_RE.test(email)) throw new HttpError(400, 'That email is not valid.')
  if (username && !USERNAME_RE.test(username)) throw new HttpError(400, 'Usernames are 3 to 63 lowercase letters, digits and hyphens.')

  const blocked = await findDoNotContact(env, { email, facebook, ref })
  if (blocked) throw new HttpError(409, `${business_name} is on the do-not-contact list (${blocked.reason || 'no reason given'}).`, { do_not_contact: true })
  const existing = await env.DB.prepare(
    'SELECT id FROM leads WHERE (?1 IS NOT NULL AND email = ?1) OR (?2 IS NOT NULL AND username = ?2) OR (?3 IS NOT NULL AND ref = ?3)',
  ).bind(email, username, ref).first()
  if (existing) throw new HttpError(409, `${business_name} already has an account (lead ${existing.id}). Add demos to it instead.`, { lead_id: existing.id })

  const password = generatePassword()
  const row = await env.DB.prepare(
    `INSERT INTO leads (business_name, email, username, ref, facebook, email_source, town, password_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
  ).bind(business_name, email, username, ref, facebook || '', String(body?.email_source || ''), String(body?.town || ''), await hashPassword(password)).first()
  return json({ lead: leadOut(row), password }, 201)
}

// DELETE /api/admin/leads/:id/ — for mistakes and tests: no do-not-contact entry
export async function deleteLead(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const l = await lead(env, id)
  const { results } = await env.DB.prepare('SELECT id FROM demos WHERE lead_id = ?').bind(l.id).all()
  for (const d of results) await deleteDemoFiles(env, d.id)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM visits WHERE lead_id = ?').bind(l.id),
    env.DB.prepare('DELETE FROM sessions WHERE lead_id = ?').bind(l.id),
    env.DB.prepare('DELETE FROM view_tokens WHERE demo_id IN (SELECT id FROM demos WHERE lead_id = ?)').bind(l.id),
    env.DB.prepare('DELETE FROM demos WHERE lead_id = ?').bind(l.id),
    env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(l.id),
  ])
  return json(null, 204)
}

// POST /api/admin/leads/:id/password/ -> { password }
export async function resetPassword(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const l = await lead(env, id)
  const password = generatePassword()
  await env.DB.batch([
    env.DB.prepare('UPDATE leads SET password_hash = ?, password_changed_at = NULL WHERE id = ?').bind(await hashPassword(password), l.id),
    env.DB.prepare('DELETE FROM sessions WHERE lead_id = ?').bind(l.id),
  ])
  return json({ password })
}

// POST /api/admin/leads/:id/demos/ { name, description, cover_path, sort_order }
export async function createDemo(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const l = await lead(env, id)
  const body = await readJson(request)
  const name = String(body?.name || '').trim()
  if (!name) throw new HttpError(400, 'name is required.')
  const cover = body?.cover_path ? safePath(body.cover_path) : ''
  if (body?.cover_path && !cover) throw new HttpError(400, 'cover_path is not a valid file path.')
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM demos WHERE lead_id = ?').bind(l.id).first()
  const row = await env.DB.prepare(
    `INSERT INTO demos (id, lead_id, name, description, cover_path, sort_order) VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
  ).bind(randomId(), l.id, name, String(body?.description || '').trim(), cover, Number.isInteger(body?.sort_order) ? body.sort_order : n).first()
  return json(row, 201)
}

// PUT /api/admin/demos/:id/files/<path> (raw bytes; Content-Type optional)
export async function putDemoFile(request, env, ctx, { id, rest }) {
  await requireAdmin(request, env)
  const d = await demo(env, id)
  const path = safePath(rest)
  if (!path) throw new HttpError(400, 'Not a valid file path.')
  const length = Number(request.headers.get('content-length') || 0)
  if (length > MAX_FILE_BYTES) throw new HttpError(413, 'Files can be at most 25 MB.')
  const type = request.headers.get('content-type')
  await env.DEMOS.put(DEMO_PREFIX(d.id) + path, request.body, {
    httpMetadata: { contentType: type && type !== 'application/octet-stream' ? type : contentType(path) },
  })
  return json({ path }, 201)
}

// POST /api/admin/demos/:id/publish/ { days = 30 }
export async function publishDemo(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const d = await demo(env, id)
  const body = await readJson(request).catch(() => ({}))
  if (!(await env.DEMOS.head(DEMO_PREFIX(d.id) + 'index.html'))) throw new HttpError(400, 'Upload index.html before publishing.')
  const days = Number(body?.days) > 0 ? Number(body.days) : 30
  const now = new Date()
  const row = await env.DB.prepare(
    "UPDATE demos SET status = 'live', published_at = ?, expires_at = ? WHERE id = ? RETURNING *",
  ).bind(now.toISOString(), new Date(now.getTime() + days * DAY).toISOString(), d.id).first()
  return json(row)
}

// POST /api/admin/demos/:id/extend/ { days = 30 } — "reply to see it again"
export async function extendDemo(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const d = await demo(env, id)
  const body = await readJson(request).catch(() => ({}))
  const days = Number(body?.days) > 0 ? Number(body.days) : 30
  const row = await env.DB.prepare('UPDATE demos SET expires_at = ? WHERE id = ? RETURNING *')
    .bind(new Date(Date.now() + days * DAY).toISOString(), d.id).first()
  return json(row)
}

// PATCH /api/admin/demos/:id/ { name?, description?, cover_path? }
export async function updateDemo(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const d = await demo(env, id)
  const body = await readJson(request)
  const cover = body?.cover_path !== undefined ? (body.cover_path ? safePath(body.cover_path) : '') : d.cover_path
  if (cover === null) throw new HttpError(400, 'cover_path is not a valid file path.')
  const row = await env.DB.prepare('UPDATE demos SET name = ?, description = ?, cover_path = ? WHERE id = ? RETURNING *')
    .bind(String(body?.name ?? d.name).trim() || d.name, String(body?.description ?? d.description).trim(), cover, d.id).first()
  return json(row)
}

// DELETE /api/admin/demos/:id/files/ — clear a demo's files before uploading a new version.
// Its id (and so the lead's link to it) stays the same.
export async function clearDemoFiles(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const d = await demo(env, id)
  await deleteDemoFiles(env, d.id)
  await env.DB.prepare('DELETE FROM view_tokens WHERE demo_id = ?').bind(d.id).run()
  return json(null, 204)
}

// DELETE /api/admin/demos/:id/
export async function deleteDemo(request, env, ctx, { id }) {
  await requireAdmin(request, env)
  const d = await demo(env, id)
  await deleteDemoFiles(env, d.id)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM view_tokens WHERE demo_id = ?').bind(d.id),
    env.DB.prepare('DELETE FROM demos WHERE id = ?').bind(d.id),
  ])
  return json(null, 204)
}

// GET /api/admin/visits/?since=ISO (default: the last 24 hours)
export async function listVisits(request, env) {
  await requireAdmin(request, env)
  const { results } = await env.DB.prepare(
    `SELECT v.at, v.kind, l.id AS lead_id, l.ref, l.business_name, l.email, l.username, d.id AS demo_id, d.name AS demo_name
       FROM visits v JOIN leads l ON l.id = v.lead_id LEFT JOIN demos d ON d.id = v.demo_id
      WHERE v.at >= ? ORDER BY v.at DESC`,
  ).bind(since(new URL(request.url))).all()
  return json(results)
}

// GET /api/admin/inquiries/?since=ISO (default: the last 24 hours)
export async function listInquiries(request, env) {
  await requireAdmin(request, env)
  const { results } = await env.DB.prepare('SELECT * FROM inquiries WHERE created_at >= ? ORDER BY created_at DESC')
    .bind(since(new URL(request.url))).all()
  return json(results)
}

// GET /api/admin/do-not-contact/
export async function listDoNotContact(request, env) {
  await requireAdmin(request, env)
  const { results } = await env.DB.prepare('SELECT * FROM do_not_contact ORDER BY added_at DESC').all()
  return json(results)
}

// POST /api/admin/do-not-contact/ { email?, facebook?, ref?, business_name, reason } (e.g. from Paloma)
// Adding someone who is already listed (by any of the three) changes nothing.
export async function addDoNotContact(request, env) {
  await requireAdmin(request, env)
  const body = await readJson(request)
  const email = clean(body?.email)?.toLowerCase() ?? null
  const facebook = clean(body?.facebook)
  const ref = clean(body?.ref)
  if (!email && !facebook && !ref) throw new HttpError(400, 'Give an email, facebook or ref.')
  if (email && !EMAIL_RE.test(email)) throw new HttpError(400, 'That email is not valid.')
  const existing = await findDoNotContact(env, { email, facebook, ref })
  if (existing) return json(existing, 200)
  const row = await env.DB.prepare(
    'INSERT INTO do_not_contact (business_name, email, facebook, ref, reason) VALUES (?, ?, ?, ?, ?) RETURNING *',
  ).bind(String(body?.business_name || ''), email, facebook, ref, String(body?.reason || '')).first()
  return json(row, 201)
}
