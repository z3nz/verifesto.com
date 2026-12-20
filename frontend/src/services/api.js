// Same origin by default: the API will live at verifesto.com/api/* on the
// Cloudflare Worker that serves the site. Override with VITE_API_BASE.
const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

export const UNREACHABLE_MESSAGE = "We couldn't reach our server. Please try again in a little while."

function apiError(message, status, body = null) {
  const err = new Error(message)
  err.status = status
  err.body = body
  // status 0: no usable answer (network failure, or something that isn't our API)
  err.unreachable = status === 0
  return err
}

function readCookie(name) {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)'))
  return match ? decodeURIComponent(match[1]) : null
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const finalHeaders = { Accept: 'application/json', ...headers }
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json'
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = readCookie('csrftoken')
    if (csrf) finalHeaders['X-CSRFToken'] = csrf
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw apiError(UNREACHABLE_MESSAGE, 0)
  }

  if (response.status === 204) return null

  // Anything that isn't JSON (an HTML fallback page, a proxy error) means the
  // API isn't there to answer.
  const contentType = response.headers.get('content-type') || ''
  const text = await response.text()
  let data = null
  if (text) {
    if (!contentType.includes('json')) throw apiError(UNREACHABLE_MESSAGE, 0)
    try {
      data = JSON.parse(text)
    } catch {
      throw apiError(UNREACHABLE_MESSAGE, 0)
    }
  }

  if (!response.ok) {
    if (response.status >= 500) throw apiError(UNREACHABLE_MESSAGE, 0, data)
    const message = data?.detail || data?.message || `Request failed (${response.status}).`
    throw apiError(message, response.status, data)
  }
  return data
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
}

export async function submitInquiry(data) {
  return request('/intake/submit/', {
    method: 'POST',
    body: {
      full_name: data.fullName,
      email: data.email,
      phone: data.phone || '',
      company: data.company || '',
      vision: data.vision,
      nda_requested: data.ndaRequested || false,
    },
  })
}
