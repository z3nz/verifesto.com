import { describe, expect, it, vi } from 'vitest'
import { validateInquiry, sendInquiryEmails } from '../../worker/api/intake.js'
import { adminNotification, clientConfirmation } from '../../worker/lib/inquiry-emails.js'
import { createMailer } from '../../worker/lib/email.js'
import { buildMessage } from '../../worker/lib/smtp.js'
import { handleApi } from '../../worker/index.js'

const GOOD = { full_name: ' Ada Baker ', email: 'Ada@Example.com', vision: 'One. Two. Three.', nda_requested: true }
const INQUIRY = { id: 7, full_name: 'Ada <b>Baker</b>', email: 'ada@example.com', phone: '', company: 'Ada & Co', vision: 'Line one.\n<script>x</script>', nda_requested: 1, created_at: '2026-12-20T12:00:00.000Z' }

function fakeDb() {
  const updates = []
  return {
    updates,
    prepare(sql) {
      return { bind: (...args) => ({ run: async () => updates.push({ sql, args }) }) }
    },
  }
}

describe('validateInquiry', () => {
  it('trims, lowercases the email and accepts a good inquiry', () => {
    const { data, errors } = validateInquiry(GOOD)
    expect(errors).toEqual({})
    expect(data).toMatchObject({ full_name: 'Ada Baker', email: 'ada@example.com', nda_requested: true, phone: '' })
  })
  it('needs three sentences, like the form', () => {
    expect(validateInquiry({ ...GOOD, vision: 'Just one.' }).errors.vision).toMatch(/3 sentences/)
  })
  it('rejects oversized fields and odd types', () => {
    const { errors, data } = validateInquiry({ ...GOOD, full_name: 'x'.repeat(201), phone: '1'.repeat(31), nda_requested: 'yes' })
    expect(errors.full_name).toBeTruthy()
    expect(errors.phone).toBeTruthy()
    expect(data.nda_requested).toBe(false)
  })
  it('handles a missing body', () => {
    expect(Object.keys(validateInquiry(null).errors).sort()).toEqual(['email', 'full_name', 'vision'])
  })
})

describe('inquiry emails', () => {
  it('escapes everything the visitor typed', () => {
    const { html } = adminNotification(INQUIRY)
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('Ada &amp; Co')
    expect(clientConfirmation(INQUIRY).html).toContain('Ada &lt;b&gt;Baker&lt;/b&gt;')
  })
  it('mentions the NDA only when asked for', () => {
    expect(clientConfirmation(INQUIRY).text).toMatch(/NDA/)
    expect(clientConfirmation({ ...INQUIRY, nda_requested: 0 }).text).not.toMatch(/NDA/)
  })
  it('leaves empty optional fields out of the plain text', () => {
    const { text } = adminNotification(INQUIRY)
    expect(text).not.toMatch(/Phone:/)
    expect(text).toMatch(/Company: Ada & Co/)
  })
})

// A pretend Gmail: answers each SMTP command, and records what it was sent.
function fakeSmtp({ authOk = true } = {}) {
  const sent = []
  let controller
  let inData = false
  const readable = new ReadableStream({ start: (c) => { controller = c; c.enqueue(new TextEncoder().encode('220 smtp.gmail.com ESMTP\r\n')) } })
  const reply = (s) => controller.enqueue(new TextEncoder().encode(s + '\r\n'))
  const writable = new WritableStream({
    write(chunk) {
      const text = new TextDecoder().decode(chunk)
      sent.push(text)
      if (inData) { inData = false; return reply('250 2.0.0 OK queued') }
      if (text.startsWith('EHLO')) return reply('250-smtp.gmail.com at your service\r\n250 AUTH LOGIN PLAIN')
      if (text.startsWith('AUTH')) return reply(authOk ? '235 2.7.0 Accepted' : '535-5.7.8 Username and Password not accepted\r\n535 5.7.8 BadCredentials')
      if (text.startsWith('MAIL') || text.startsWith('RCPT')) return reply('250 OK')
      if (text.startsWith('DATA')) { inData = true; return reply('354 Go ahead') }
      if (text.startsWith('QUIT')) { reply('221 bye'); return controller.close() }
    },
  })
  const connect = vi.fn(() => ({ readable, writable, close: async () => {} }))
  return { connect, sent }
}

const SMTP_ENV = { SMTP_USER: 'adam@verifesto.com', SMTP_PASSWORD: 'app-pass', EMAIL_FROM: 'Verifesto Studios <adam@verifesto.com>' }

describe('mailer (Google Workspace SMTP)', () => {
  it('is off without an app password', () => {
    expect(createMailer({ SMTP_USER: 'adam@verifesto.com' }).enabled).toBe(false)
  })

  it('logs in to smtp.gmail.com:465 over TLS and sends the message', async () => {
    const smtp = fakeSmtp()
    await createMailer(SMTP_ENV, smtp.connect).send({ to: ['adam@verifesto.com'], replyTo: 'ada@example.com', subject: 'New inquiry: Zoë', text: 'Hi', html: '<p>Hi</p>' })
    expect(smtp.connect).toHaveBeenCalledWith({ hostname: 'smtp.gmail.com', port: 465 }, expect.objectContaining({ secureTransport: 'on' }))
    const [ehlo, auth, mailFrom, rcpt, data, message] = smtp.sent
    expect(ehlo).toBe('EHLO verifesto.com\r\n')
    expect(atob(auth.slice('AUTH PLAIN '.length).trim())).toBe('\0adam@verifesto.com\0app-pass')
    expect(mailFrom).toBe('MAIL FROM:<adam@verifesto.com>\r\n')
    expect(rcpt).toBe('RCPT TO:<adam@verifesto.com>\r\n')
    expect(data).toBe('DATA\r\n')
    expect(message).toContain('From: "Verifesto Studios" <adam@verifesto.com>')
    expect(message).toContain('Reply-To: ada@example.com')
    expect(message).toContain('Subject: =?UTF-8?B?')
    expect(message.endsWith('\r\n.\r\n')).toBe(true)
  })

  it('reports a rejected login', async () => {
    const smtp = fakeSmtp({ authOk: false })
    await expect(createMailer(SMTP_ENV, smtp.connect).send({ to: 'x@y.co', subject: 's', text: 't', html: 'h' })).rejects.toThrow(/AUTH failed.*BadCredentials/)
  })
})

describe('buildMessage', () => {
  it('cannot be given extra headers through the subject or reply-to', () => {
    const msg = buildMessage({ from: 'a@b.co', to: ['c@d.co'], replyTo: 'x@y.co\r\nBcc: evil@z.co', subject: 'Hi\r\nBcc: evil@z.co', text: 't', html: 'h' })
    expect(msg).not.toMatch(/\r\nBcc:/)
  })
  it('sends both plain text and HTML, base64-encoded in short lines', () => {
    const msg = buildMessage({ from: 'a@b.co', to: ['c@d.co'], subject: 's', text: 'x'.repeat(500), html: '<p>é</p>' })
    expect(msg).toContain('Content-Type: text/plain; charset=UTF-8')
    expect(msg).toContain('Content-Type: text/html; charset=UTF-8')
    expect(msg.split('\r\n').every((line) => line.length <= 998)).toBe(true)
  })
})

describe('sendInquiryEmails', () => {
  it('records sent, failed or off per email, and never throws', async () => {
    const DB = fakeDb()
    const mailer = { enabled: true, send: vi.fn(async (m) => { if (m.to === 'ada@example.com') throw new Error('nope') }) }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(sendInquiryEmails({ DB, NOTIFY_TO: 'adam@verifesto.com, k@verifesto.com' }, INQUIRY, mailer)).resolves.toEqual(['sent', 'failed'])
    expect(mailer.send.mock.calls[0][0]).toMatchObject({ to: ['adam@verifesto.com', 'k@verifesto.com'], replyTo: 'ada@example.com' })
    expect(DB.updates.map((u) => u.args)).toEqual([['sent', 7], ['failed', 7]])

    const off = fakeDb()
    await expect(sendInquiryEmails({ DB: off }, INQUIRY, createMailer({}))).resolves.toEqual(['off', 'off'])

    // SEND_CONFIRMATION=false: only the notification goes out
    const one = fakeDb()
    const send = vi.fn(async () => {})
    await expect(sendInquiryEmails({ DB: one, SEND_CONFIRMATION: 'false' }, INQUIRY, { enabled: true, send })).resolves.toEqual(['sent', 'off'])
    expect(send).toHaveBeenCalledTimes(1)
  })
})

describe('handleApi', () => {
  const ctx = { waitUntil: () => {} }
  it('404s unknown paths and 405s wrong methods', async () => {
    expect((await handleApi(new Request('https://v.co/api/nope'), {}, ctx)).status).toBe(404)
    expect((await handleApi(new Request('https://v.co/api/intake/submit/'), {}, ctx)).status).toBe(405)
  })
  it('turns an unexpected error into a 500 without details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const env = { DB: { prepare: () => { throw new Error('db down') } } }
    const req = new Request('https://v.co/api/intake/submit/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(GOOD) })
    const res = await handleApi(req, env, ctx)
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ detail: 'Something went wrong on our side.' })
  })
  it('refuses posts from other sites', async () => {
    const req = new Request('https://v.co/api/intake/submit/', { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' })
    expect((await handleApi(req, {}, ctx)).status).toBe(403)
  })
})
