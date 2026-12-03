const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const app = require('../src/app')

let server
let baseUrl
const priorAiFlag = process.env.MAKESENSE_AI_DRAFT

before(async () => {
  process.env.MAKESENSE_AI_DRAFT = '0'
  server = app.listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  if (priorAiFlag === undefined) delete process.env.MAKESENSE_AI_DRAFT
  else process.env.MAKESENSE_AI_DRAFT = priorAiFlag
})

test('known synthetic fixture returns a generated PDF', async () => {
  const response = await fetch(`${baseUrl}/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'demo' }),
  })
  const bytes = Buffer.from(await response.arrayBuffer())
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /application\/pdf/)
  assert.match(bytes.toString('ascii', 0, 4), /%PDF/)
  assert.equal((bytes.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1, 'report should contain exactly one page')
})

test('unknown company returns a structured 404', async () => {
  const response = await fetch(`${baseUrl}/research`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'UNKNOWN' }),
  })
  assert.equal(response.status, 404)
  assert.match((await response.json()).error, /unavailable/i)
})

test('unsupported comparison is stopped before report generation', async () => {
  const response = await fetch(`${baseUrl}/research`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'DEMO', query: 'Compare DEMO with another company' }),
  })
  assert.equal(response.status, 422)
  assert.equal((await response.json()).stage, 'unsupported')
})

test('malformed JSON receives a structured 400', async () => {
  const response = await fetch(`${baseUrl}/research`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  })
  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /valid JSON/i)
})

test('oversized request receives a structured 413', async () => {
  const response = await fetch(`${baseUrl}/research`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'DEMO', query: 'x'.repeat(9000) }),
  })
  assert.equal(response.status, 413)
})

test('selected ending year generates its own single-page A4 PDF', async () => {
  const response = await fetch(`${baseUrl}/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'DEMO', financialYear: 2024 }),
  })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-disposition'), /SAMPLE-FY2024-equity-research\.pdf/)
  const body = Buffer.from(await response.arrayBuffer()).toString('latin1')
  assert.equal((body.match(/\/Type\s*\/Page\b/g) || []).length, 1)
  assert.match(body, /\/MediaBox\s*\[0 0 595\.28 841\.89\]/)
})

test('unsupported and malformed ending years return structured errors', async () => {
  for (const [financialYear, status] of [[2022, 404], ['2025', 400]]) {
    const response = await fetch(`${baseUrl}/research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: 'DEMO', financialYear }),
    })
    assert.equal(response.status, status)
    assert.match((await response.json()).error, /financial year/i)
  }
})

test('unsupported PDF themes and malformed company identifiers return clear errors', async () => {
  for (const [body, status, message] of [
    [{ symbol: 'TCS', theme: 'neon' }, 400, /PDF theme/],
    [{ symbol: '../TCS' }, 400, /invalid characters/],
  ]) {
    const response = await fetch(`${baseUrl}/api/research`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    assert.equal(response.status, status)
    assert.match((await response.json()).error, message)
  }
})

test('explicit Light and Dark themes return separate single-page downloads', async () => {
  for (const theme of ['light', 'dark']) {
    const response = await fetch(`${baseUrl}/research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: 'DEMO', financialYear: 2025, theme }),
    })
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-disposition'), new RegExp(`-equity-research-${theme}\\.pdf`))
    const pdf = Buffer.from(await response.arrayBuffer())
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1)
  }
})

test('company catalog exposes audited periods and a distinct NSE company', async () => {
  const response = await fetch(`${baseUrl}/api/research/companies`)
  assert.equal(response.status, 200)
  const catalog = await response.json()
  assert.equal(catalog.length, 10)
  assert.deepEqual(catalog.find(company => company.bse === '500180').years, [2024, 2025, 2026])
  assert.equal(catalog.find(company => company.ticker === 'NSE-INDIA').bse, undefined)
})

test('filing-backed report generation requires an authenticated account', async () => {
  const response = await fetch(`${baseUrl}/api/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'HDFCBANK', theme: 'light', financialYear: 2026 }),
  })
  assert.equal(response.status, 401)
  assert.match((await response.json()).error, /sign in/i)
})
