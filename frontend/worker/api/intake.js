import { HttpError, json, readJson, checkOrigin } from '../lib/http.js'
import { createMailer } from '../lib/email.js'
import { adminNotification, clientConfirmation } from '../lib/inquiry-emails.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function countSentences(text) {
  return (text.trim().match(/[.!?]+/g) || []).length
}

// Same rules as the form (useIntakeForm), checked again on the server.
export function validateInquiry(body) {
  const str = (v) => (typeof v === 'string' ? v.trim() : '')
  const data = {
    full_name: str(body?.full_name),
    email: str(body?.email).toLowerCase(),
    phone: str(body?.phone),
    company: str(body?.company),
    vision: str(body?.vision),
    nda_requested: body?.nda_requested === true,
  }
  const errors = {}
  if (data.full_name.length < 2) errors.full_name = 'Please enter your name (at least 2 characters).'
  else if (data.full_name.length > 200) errors.full_name = 'Please keep your name under 200 characters.'
  if (!EMAIL_RE.test(data.email) || data.email.length > 254) errors.email = 'Please enter a valid email address.'
  if (data.phone.length > 30) errors.phone = 'Please keep the phone number under 30 characters.'
  if (data.company.length > 200) errors.company = 'Please keep the company name under 200 characters.'
  if (!data.vision) errors.vision = 'Please share your vision with us.'
  else if (countSentences(data.vision) < 3) errors.vision = "We'd love to hear a bit more: please write at least 3 sentences."
  else if (data.vision.length > 10000) errors.vision = 'Please keep your vision under 10,000 characters.'
  return { data, errors }
}

async function sendAndRecord(env, mailer, inquiry, column, message) {
  let status = 'off'
  if (mailer.enabled) {
    try {
      await mailer.send(message)
      status = 'sent'
    } catch (err) {
      console.error(`inquiry ${inquiry.id}: ${column} failed`, err)
      status = 'failed'
    }
  }
  await env.DB.prepare(`UPDATE inquiries SET ${column} = ? WHERE id = ?`).bind(status, inquiry.id).run()
  return status
}

export async function sendInquiryEmails(env, inquiry, mailer = createMailer(env)) {
  const notify = adminNotification(inquiry)
  const confirm = clientConfirmation(inquiry)
  const to = (env.NOTIFY_TO || 'adam@verifesto.com').split(',').map((s) => s.trim()).filter(Boolean)
  // One after the other: a single SMTP login at a time is kinder to Gmail.
  const notified = await sendAndRecord(env, mailer, inquiry, 'notify_status', { to, replyTo: inquiry.email, ...notify })
  if (env.SEND_CONFIRMATION === 'false') {
    await env.DB.prepare('UPDATE inquiries SET confirm_status = ? WHERE id = ?').bind('off', inquiry.id).run()
    return [notified, 'off']
  }
  const confirmed = await sendAndRecord(env, mailer, inquiry, 'confirm_status', { to: inquiry.email, ...confirm })
  return [notified, confirmed]
}

// POST /api/intake/submit/
export async function submitInquiry(request, env, ctx) {
  checkOrigin(request, env)

  if (env.INTAKE_LIMITER) {
    const key = request.headers.get('cf-connecting-ip') || 'unknown'
    const { success } = await env.INTAKE_LIMITER.limit({ key })
    if (!success) throw new HttpError(429, 'Too many inquiries at once. Please wait a minute and try again.')
  }

  const body = await readJson(request)
  // Bots fill in every field, including this one, which people never see.
  if (typeof body?.website === 'string' && body.website.trim()) return json({ ok: true }, 201)

  const { data, errors } = validateInquiry(body)
  if (Object.keys(errors).length) throw new HttpError(400, 'Please check the form.', { errors })

  const inquiry = await env.DB.prepare(
    `INSERT INTO inquiries (full_name, email, phone, company, vision, nda_requested)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING id, full_name, email, phone, company, vision, nda_requested, created_at`,
  )
    .bind(data.full_name, data.email, data.phone, data.company, data.vision, data.nda_requested ? 1 : 0)
    .first()

  // The inquiry is saved; email never holds up or fails the response.
  ctx.waitUntil(sendInquiryEmails(env, inquiry))

  return json({ id: inquiry.id, created_at: inquiry.created_at }, 201)
}
