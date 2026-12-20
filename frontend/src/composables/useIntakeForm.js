import { reactive, computed } from 'vue'
import { submitInquiry } from '../services/api.js'

const PAGES = ['cover', 'welcome', 'contact', 'vision', 'review', 'confirmation']

// Singleton state — shared across all component calls
const state = reactive({
  currentPage: 'cover',
  direction: 'forward', // 'forward' | 'back' | 'book-open'
  formData: {
    fullName: '',
    email: '',
    phone: '',
    company: '',
    vision: '',
    ndaRequested: false,
  },
  errors: {},
  isSubmitting: false,
  submitError: '',
  // mailto: link with the inquiry filled in, offered when submitting fails
  fallbackMailto: '',
})

export const INQUIRY_EMAIL = 'adam@verifesto.com'

export function buildInquiryMailto(data) {
  const lines = [
    `Name: ${data.fullName || ''}`,
    `Email: ${data.email || ''}`,
  ]
  if (data.phone) lines.push(`Phone: ${data.phone}`)
  if (data.company) lines.push(`Company: ${data.company}`)
  if (data.ndaRequested) lines.push('Mutual NDA requested: yes')
  lines.push('', 'My vision:', data.vision || '')

  const subject = `Project inquiry from ${(data.fullName || '').trim() || 'the website'}`
  return `mailto:${INQUIRY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

function countSentences(text) {
  const trimmed = text.trim()
  if (!trimmed) return 0
  const endings = trimmed.match(/[.!?]+/g)
  return endings ? endings.length : 0
}

function validateContact() {
  const errors = {}
  const { fullName, email } = state.formData
  if (!fullName || fullName.trim().length < 2) {
    errors.fullName = 'Please enter your name (at least 2 characters).'
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!email || !emailRegex.test(email.trim())) {
    errors.email = 'Please enter a valid email address.'
  }
  return errors
}

function validateVision() {
  const errors = {}
  const { vision } = state.formData
  if (!vision || vision.trim().length === 0) {
    errors.vision = 'Please share your vision with us.'
  } else if (countSentences(vision) < 3) {
    errors.vision = "We'd love to hear a bit more — please write at least 3 sentences."
  }
  return errors
}

export function useIntakeForm() {
  const currentPage = computed(() => state.currentPage)
  const formData = computed(() => state.formData)
  const errors = computed(() => state.errors)
  const isSubmitting = computed(() => state.isSubmitting)
  const submitError = computed(() => state.submitError)
  const fallbackMailto = computed(() => state.fallbackMailto)
  const direction = computed(() => state.direction)

  const formPageIndex = computed(() => {
    const map = { welcome: 0, contact: 1, vision: 2, review: 3 }
    return map[state.currentPage] ?? -1
  })
  const totalFormPages = 4

  function goTo(page) {
    const fromIndex = PAGES.indexOf(state.currentPage)
    const toIndex = PAGES.indexOf(page)
    state.direction = toIndex > fromIndex ? 'forward' : 'back'
    state.errors = {}
    state.submitError = ''
    state.fallbackMailto = ''
    state.currentPage = page
  }

  function beginStory() {
    state.direction = 'book-open'
    state.errors = {}
    state.submitError = ''
    state.fallbackMailto = ''
    state.currentPage = 'welcome'
  }

  function next() {
    const idx = PAGES.indexOf(state.currentPage)
    if (state.currentPage === 'contact') {
      const errs = validateContact()
      if (Object.keys(errs).length) { state.errors = errs; return }
    }
    if (state.currentPage === 'vision') {
      const errs = validateVision()
      if (Object.keys(errs).length) { state.errors = errs; return }
    }
    if (idx < PAGES.length - 1) {
      state.direction = 'forward'
      state.errors = {}
      state.submitError = ''
      state.fallbackMailto = ''
      state.currentPage = PAGES[idx + 1]
    }
  }

  function back() {
    const idx = PAGES.indexOf(state.currentPage)
    if (idx > 0) {
      state.direction = 'back'
      state.errors = {}
      state.submitError = ''
      state.fallbackMailto = ''
      state.currentPage = PAGES[idx - 1]
    }
  }

  async function submit() {
    state.isSubmitting = true
    state.submitError = ''
    state.fallbackMailto = ''
    try {
      await submitInquiry(state.formData)
      state.direction = 'forward'
      state.errors = {}
      state.currentPage = 'confirmation'
    } catch (err) {
      state.submitError = err?.unreachable
        ? "Our form couldn't reach us just now, but your story isn't lost. Send it by email instead: we've filled it in for you."
        : `${err?.message || 'Something went wrong.'} You can also send it by email instead: we've filled it in for you.`
      state.fallbackMailto = buildInquiryMailto(state.formData)
    } finally {
      state.isSubmitting = false
    }
  }

  function reset() {
    state.currentPage = 'cover'
    state.direction = 'back'
    state.formData.fullName = ''
    state.formData.email = ''
    state.formData.phone = ''
    state.formData.company = ''
    state.formData.vision = ''
    state.formData.ndaRequested = false
    state.errors = {}
    state.submitError = ''
    state.fallbackMailto = ''
    state.isSubmitting = false
  }

  function updateField(field, value) {
    state.formData[field] = value
    if (state.errors[field]) {
      const newErrors = { ...state.errors }
      delete newErrors[field]
      state.errors = newErrors
    }
  }

  return {
    currentPage,
    formData,
    errors,
    isSubmitting,
    submitError,
    fallbackMailto,
    direction,
    formPageIndex,
    totalFormPages,
    countSentences,
    beginStory,
    goTo,
    next,
    back,
    submit,
    reset,
    updateField,
  }
}
