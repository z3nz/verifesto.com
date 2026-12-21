import { describe, expect, it, vi } from 'vitest'
import { validateInquiry, sendInquiryEmails } from '../../worker/api/intake.js'
import { adminNotification, clientConfirmation } from '../../worker/lib/inquiry-emails.js'
import { createMailer } from '../../worker/lib/email.js'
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

describe('mailer', () => {
  it('is off without an API key', () => {
    expect(createMailer({}).enabled).toBe(false)
  })
  it('posts to Resend with reply-to', async () => {
    const fetch = vi.fn(async () => new Response('{}', { status: 200 }))
    await createMailer({ RESEND_API_KEY: 'k', EMAIL_FROM: 'V <a@b.co>' }, fetch).send({ to: 'x@y.co', subject: 's', html: 'h', text: 't', replyTo: 'r@y.co' })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.headers.Authorization).toBe('Bearer k')
    expect(JSON.parse(init.body)).toMatchObject({ from: 'V <a@b.co>', to: ['x@y.co'], reply_to: 'r@y.co' })
  })
  it('throws on a provider error', async () => {
    const fetch = vi.fn(async () => new Response('bad key', { status: 401 }))
    await expect(createMailer({ RESEND_API_KEY: 'k' }, fetch).send({ to: 'x@y.co' })).rejects.toThrow(/401/)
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
