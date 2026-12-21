// Passwords, sessions and tokens for the portal. Everything secret is stored
// only as a hash: a leaked database reveals no passwords and no live sessions.
import { WORDS } from './words.js'
import { HttpError } from './http.js'

const enc = new TextEncoder()
const PBKDF2_ITERATIONS = 100_000 // the most Workers allow
export const SESSION_DAYS = 30
export const SESSION_COOKIE = 'vs_session'

function toBase64Url(bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromBase64Url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

export function randomToken(bytes = 32) {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)))
}

// Unbiased random integer below n.
function randomBelow(n) {
  const limit = Math.floor(0x1_0000_0000 / n) * n
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return buf[0] % n
}

// Lowercase letters and digits without look-alikes: hard to guess, easy to read.
export function randomId(length = 12) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length }, () => alphabet[randomBelow(alphabet.length)]).join('')
}

// Four random words, e.g. "acorn-latch-mango-rift".
export function generatePassword(words = 4) {
  return Array.from({ length: words }, () => WORDS[randomBelow(WORDS.length)]).join('-')
}

export async function sha256(s) {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))))
}

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS)
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(hash)}`
}

function equalBytes(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export async function verifyPassword(password, stored) {
  const [scheme, iterations, salt, hash] = String(stored).split('$')
  if (scheme !== 'pbkdf2-sha256') return false
  const actual = await pbkdf2(password, fromBase64Url(salt), Number(iterations))
  return equalBytes(actual, fromBase64Url(hash))
}

// Compares two secrets in constant time (by comparing their hashes).
export async function sameSecret(a, b) {
  const [x, y] = await Promise.all([sha256(String(a)), sha256(String(b))])
  return equalBytes(enc.encode(x), enc.encode(y))
}

export function parseCookies(request) {
  const out = {}
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

export function sessionCookie(token, maxAgeSeconds = SESSION_DAYS * 86400) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`
}

export function clearSessionCookie() {
  return sessionCookie('', 0)
}

export function isoIn(seconds) {
  return new Date(Date.now() + seconds * 1000).toISOString()
}

export async function createSession(env, leadId) {
  const token = randomToken()
  await env.DB.prepare('INSERT INTO sessions (token_hash, lead_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), leadId, isoIn(SESSION_DAYS * 86400))
    .run()
  return token
}

// The signed-in lead, or null.
export async function currentLead(request, env) {
  const token = parseCookies(request)[SESSION_COOKIE]
  if (!token) return null
  const row = await env.DB.prepare(
    `SELECT l.id, l.business_name, l.email, l.username, l.ref, l.facebook, l.password_changed_at, s.token_hash
       FROM sessions s JOIN leads l ON l.id = s.lead_id
      WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(await sha256(token), new Date().toISOString())
    .first()
  return row || null
}

export async function requireLead(request, env) {
  const lead = await currentLead(request, env)
  if (!lead) throw new HttpError(401, 'Please sign in.')
  return lead
}

export async function requireAdmin(request, env) {
  const header = request.headers.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!env.ADMIN_TOKEN || !token || !(await sameSecret(token, env.ADMIN_TOKEN))) {
    throw new HttpError(401, 'Admin token required.')
  }
}
