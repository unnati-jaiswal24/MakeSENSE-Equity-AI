import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestResearchPdf } from './researchApi.js'

test('requests the existing endpoint and accepts its PDF attachment', async (context) => {
  const bytes = new Blob(['%PDF-1.4 demo'], { type: 'application/pdf' })
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/research')
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), { symbol: 'DEMO', query: '', financialYear: 2025, theme: 'light' })
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="DEMO-equity-research.pdf"',
        'X-Report-Id': 'public-sample-does-not-set-id',
      },
    })
  })

  const result = await requestResearchPdf({ symbol: 'DEMO', financialYear: 2025, theme: 'light' })
  assert.equal(result.filename, 'DEMO-equity-research.pdf')
  assert.equal(result.reportId, 'public-sample-does-not-set-id')
  assert.equal(new TextDecoder().decode(await result.blob.slice(0, 4).arrayBuffer()), '%PDF')
})

test('shows a structured backend error message', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response(
    JSON.stringify({ error: 'Company unavailable in fixture data' }),
    { status: 404, headers: { 'Content-Type': 'application/json' } },
  ))
  await assert.rejects(
    requestResearchPdf({ symbol: 'UNKNOWN' }),
    /Company unavailable in fixture data/,
  )
})

test('handles network failures with an actionable message', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline') })
  await assert.rejects(
    requestResearchPdf({ symbol: 'DEMO' }),
    /Check that the backend is running/,
  )
})

test('forwards cancellation and preserves AbortError for an obsolete selection', async (context) => {
  const controller = new AbortController()
  context.mock.method(globalThis, 'fetch', (_url, options) => new Promise((_resolve, reject) => {
    assert.equal(options.signal, controller.signal)
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
  }))
  const request = requestResearchPdf({ symbol: 'TCS', financialYear: 2026, signal: controller.signal })
  controller.abort()
  await assert.rejects(request, error => error.name === 'AbortError')
})

test('rejects a non-PDF success response', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response(
    JSON.stringify({ ok: true }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  ))
  await assert.rejects(requestResearchPdf({ symbol: 'DEMO' }), /unexpected response/)
})

test('rejects invalid PDF bytes', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response(
    new Blob(['not a pdf'], { type: 'application/pdf' }),
    { status: 200, headers: { 'Content-Type': 'application/pdf' } },
  ))
  await assert.rejects(requestResearchPdf({ symbol: 'DEMO' }), /invalid PDF file/)
})
