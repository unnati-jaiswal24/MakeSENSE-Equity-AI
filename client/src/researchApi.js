import { authFetch } from './authApi.js'

const endpoint = '/api/research'

async function readError(response) {
  try {
    const body = await response.json()
    return typeof body.error === 'string' && body.error.trim()
      ? body.error
      : `Research request failed (${response.status}).`
  } catch {
    return `Research request failed (${response.status}).`
  }
}

export async function requestResearchPdf({ symbol, query = '', financialYear, theme, signal }) {
  let response
  try {
    response = await authFetch(endpoint, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/pdf, application/json' },
      body: JSON.stringify({ symbol, query, financialYear, theme }),
    })
  } catch (failure) {
    if (signal?.aborted) throw failure
    throw new Error('Could not reach the research API. Check that the backend is running.')
  }

  if (!response.ok) throw new Error(await readError(response))
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/pdf')) {
    throw new Error('The research API returned an unexpected response instead of a PDF.')
  }

  const blob = await response.blob()
  const signature = new TextDecoder().decode(await blob.slice(0, 4).arrayBuffer())
  if (blob.size < 5 || signature !== '%PDF') {
    throw new Error('The research API returned an invalid PDF file.')
  }

  const disposition = response.headers.get('content-disposition') || ''
  const filename = disposition.match(/filename\*?=(?:UTF-8''|\")?([^\";]+)/i)?.[1]
  const safeFilename = decodeURIComponent(filename || `${symbol}-equity-research.pdf`)
    .replace(/[\\/]/g, '_')

  return { blob, filename: safeFilename, reportId: response.headers.get('X-Report-Id') }
}

export async function getResearchCompanies(signal) {
  const response = await fetch(endpoint + '/companies', { signal })
  if (!response.ok) throw new Error(await readError(response))
  return response.json()
}
