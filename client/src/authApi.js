let accessToken = null
let refreshPromise = null

const expiredEvent = 'makesense:session-expired'

export function setAccessToken(token) {
  accessToken = typeof token === 'string' && token ? token : null
}

export function clearAccessToken() {
  accessToken = null
}

async function readJson(response, fallback) {
  try {
    const body = await response.json()
    return body && typeof body === 'object' ? body : fallback
  } catch {
    return fallback
  }
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }).then(async (response) => {
      const body = await readJson(response, {})
      if (!response.ok || !body.accessToken) {
        clearAccessToken()
        if (response.status === 401) window.dispatchEvent(new Event(expiredEvent))
        return null
      }
      setAccessToken(body.accessToken)
      return body
    }).finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

export async function authFetch(url, options = {}) {
  const headers = new Headers(options.headers || {})
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const request = { ...options, headers, credentials: 'include' }
  let response = await fetch(url, request)
  const refreshExcluded = ['/api/auth/login', '/api/auth/signup', '/api/auth/refresh'].includes(url)
  if (response.status !== 401 || refreshExcluded || options.skipRefresh) return response
  const refreshed = await refreshSession()
  if (!refreshed) return response
  const retryHeaders = new Headers(options.headers || {})
  retryHeaders.set('Authorization', `Bearer ${refreshed.accessToken}`)
  response = await fetch(url, { ...options, headers: retryHeaders, credentials: 'include' })
  if (response.status === 401) {
    clearAccessToken()
    window.dispatchEvent(new Event(expiredEvent))
  }
  return response
}

async function submitCredentials(path, credentials) {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
  const body = await readJson(response, {})
  if (!response.ok) throw new Error(body.error || 'Authentication could not be completed.')
  setAccessToken(body.accessToken)
  return body
}

export const signUp = (credentials) => submitCredentials('/api/auth/signup', credentials)
export const signIn = (credentials) => submitCredentials('/api/auth/login', credentials)
export const restoreSession = refreshSession

export async function getCurrentUser() {
  const response = await authFetch('/api/auth/me')
  const body = await readJson(response, {})
  if (!response.ok) throw new Error(body.error || 'Authentication is required.')
  return body.user
}

export async function signOut() {
  try {
    await authFetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  } finally {
    clearAccessToken()
    window.dispatchEvent(new Event(expiredEvent))
  }
}

export async function getReports({ saved = false } = {}) {
  const query = saved ? '?saved=true' : ''
  const response = await authFetch('/api/reports' + query)
  const body = await readJson(response, {})
  if (!response.ok) throw new Error(body.error || 'Report history could not be loaded.')
  return body.reports || []
}

export async function getReport(id) {
  const response = await authFetch('/api/reports/' + encodeURIComponent(id))
  const body = await readJson(response, {})
  if (!response.ok) {
    const error = new Error(body.error || 'Report not found.')
    error.status = response.status
    throw error
  }
  return body.report
}

export async function updateReportSaved(id, saved) {
  const response = await authFetch('/api/reports/' + encodeURIComponent(id) + '/saved', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ saved }),
  })
  const body = await readJson(response, {})
  if (!response.ok) throw new Error(body.error || 'Report could not be updated.')
  return body.report
}

export async function fetchReportPdf(id) {
  const response = await authFetch('/api/reports/' + encodeURIComponent(id) + '/pdf')
  if (!response.ok) {
    const body = await readJson(response, {})
    const error = new Error(body.error || 'Report could not be downloaded.')
    error.status = response.status
    throw error
  }
  return response.blob()
}
