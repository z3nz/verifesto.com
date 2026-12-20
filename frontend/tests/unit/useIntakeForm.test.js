import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockFetch } from './helpers.js'

let mod
beforeEach(async () => {
  vi.resetModules()
  mod = await import('../../src/composables/useIntakeForm.js')
})
afterEach(() => vi.unstubAllGlobals())

const VISION = 'We sell bread. Our site is slow. We want online orders.'

function fillValidForm(form) {
  form.updateField('fullName', 'Ada Baker')
  form.updateField('email', 'ada@example.com')
  form.updateField('company', 'Ada & Co')
  form.updateField('vision', VISION)
  form.updateField('ndaRequested', true)
}

describe('buildInquiryMailto', () => {
  it('addresses Adam and carries every field, encoded', () => {
    const link = mod.buildInquiryMailto({
      fullName: 'Ada Baker', email: 'ada@example.com', phone: '555 0100',
      company: 'Ada & Co', vision: VISION, ndaRequested: true,
    })
    expect(link.startsWith('mailto:adam@verifesto.com?')).toBe(true)
    const params = new URLSearchParams(link.split('?')[1])
    expect(params.get('subject')).toBe('Project inquiry from Ada Baker')
    const body = params.get('body')
    expect(body).toContain('Name: Ada Baker')
    expect(body).toContain('Email: ada@example.com')
    expect(body).toContain('Phone: 555 0100')
    expect(body).toContain('Company: Ada & Co')
    expect(body).toContain('Mutual NDA requested: yes')
    expect(body).toContain(VISION)
    // "&" must be encoded or it would end the body early
    expect(link).not.toContain('Ada & Co')
  })

  it('leaves out empty optional fields', () => {
    const body = new URLSearchParams(
      mod.buildInquiryMailto({ fullName: 'Ada', email: 'a@b.co', vision: 'x' }).split('?')[1],
    ).get('body')
    expect(body).not.toContain('Phone:')
    expect(body).not.toContain('Company:')
    expect(body).not.toContain('NDA')
  })
})

describe('submit', () => {
  it('offers the mailto fallback when the API is unreachable', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    const form = mod.useIntakeForm()
    fillValidForm(form)
    await form.submit()
    expect(form.currentPage.value).not.toBe('confirmation')
    expect(form.submitError.value).toMatch(/by email/)
    expect(form.fallbackMailto.value).toContain('mailto:adam@verifesto.com')
    expect(form.isSubmitting.value).toBe(false)
  })

  it('goes to confirmation on success, with no fallback', async () => {
    mockFetch(async () => jsonResponse(201, { id: 1 }))
    const form = mod.useIntakeForm()
    fillValidForm(form)
    await form.submit()
    expect(form.currentPage.value).toBe('confirmation')
    expect(form.fallbackMailto.value).toBe('')
  })

  it('clears the fallback when moving between pages', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    const form = mod.useIntakeForm()
    fillValidForm(form)
    await form.submit()
    form.goTo('contact')
    expect(form.fallbackMailto.value).toBe('')
    expect(form.submitError.value).toBe('')
  })
})
