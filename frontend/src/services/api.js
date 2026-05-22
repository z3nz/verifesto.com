const API_BASE = import.meta.env.DEV ? '/api' : 'https://api.verifesto.com/api'

function readCookie(name) {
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

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: finalHeaders,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (response.status === 204) return null

  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (!response.ok) {
    const message = data?.detail || data?.message || `Request failed (${response.status}).`
    const err = new Error(message)
    err.status = response.status
    err.body = data
    throw err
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
