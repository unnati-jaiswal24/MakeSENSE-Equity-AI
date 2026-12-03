const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')
const { after, before, test } = require('node:test')
const app = require('../src/app')
const { getPrisma, disconnectPrisma } = require('../src/db/prisma')

const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173'
const password = 'LongPassphrase!2026'
let server
let baseUrl
const users = []

before(async () => {
  await getPrisma().$connect()
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve))
  const prisma = getPrisma()
  for (const userId of users) {
    await prisma.report.deleteMany({ where: { userId } })
    await prisma.sessionRefreshToken.deleteMany({ where: { session: { userId } } })
    await prisma.session.deleteMany({ where: { userId } })
    await prisma.user.deleteMany({ where: { id: userId } })
  }
  await disconnectPrisma()
})

function cookieFrom(response) {
  const values = response.headers.getSetCookie?.() || [response.headers.get('set-cookie') || '']
  return values.map((value) => value.split(';')[0]).find((value) => value.startsWith('makesense_refresh=')) || ''
}

async function request(path, { accessToken, cookie, headers: suppliedHeaders, ...options } = {}) {
  const headers = new Headers(suppliedHeaders || {})
  headers.set('Origin', origin)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (cookie) headers.set('Cookie', cookie)
  return fetch(baseUrl + path, { ...options, headers })
}

async function signUp(email) {
  const response = await request('/api/auth/signup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await response.json()
  if (response.ok) users.push(body.user.id)
  return { response, body, cookie: cookieFrom(response) }
}

test('authentication, rotation, private report history, and ownership are enforced', async () => {
  const catalog = await request('/api/research/companies')
  assert.equal(catalog.status, 200, 'company catalog stays public')
  const catalogItems = await catalog.json()
  assert.equal(catalogItems.length, 10)

  const anonymousHistory = await request('/api/reports')
  assert.equal(anonymousHistory.status, 401)
  const anonymousReport = await request('/api/research', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'TCS', financialYear: 2026 }),
  })
  assert.equal(anonymousReport.status, 401)

  const suffix = crypto.randomUUID()
  const first = await signUp(`  owner-${suffix}@example.test  `)
  assert.equal(first.response.status, 201)
  assert.equal(first.body.user.email, `owner-${suffix}@example.test`)
  assert.equal('passwordHash' in first.body.user, false)
  assert.equal('passwordHash' in first.body, false)
  assert.match(first.cookie, /^makesense_refresh=/)
  const cookieHeader = first.response.headers.get('set-cookie') || ''
  assert.match(cookieHeader, /HttpOnly/i)
  assert.match(cookieHeader, /SameSite=Lax/i)
  const owner = { accessToken: first.body.accessToken, cookie: first.cookie }

  const duplicate = await signUp(`OWNER-${suffix}@EXAMPLE.TEST`)
  assert.equal(duplicate.response.status, 409)

  const restored = await request('/api/auth/refresh', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', cookie: owner.cookie,
  })
  assert.equal(restored.status, 200, 'refresh restores a session after a page reload')
  const restoredBody = await restored.json()
  const previousCookie = owner.cookie
  owner.cookie = cookieFrom(restored)
  owner.accessToken = restoredBody.accessToken
  assert.notEqual(owner.cookie, previousCookie, 'refresh rotates the cookie token')
  const me = await request('/api/auth/me', owner)
  assert.equal(me.status, 200)

  const badLogin = await request('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `missing-${suffix}@example.test`, password }),
  })
  assert.equal(badLogin.status, 401)
  assert.equal((await badLogin.json()).error, 'Email or password is incorrect.')

  const invalidJwt = await request('/api/reports', { accessToken: 'not.a.valid.jwt' })
  assert.equal(invalidJwt.status, 401)
  const expiredJwt = jwt.sign({ sid: 'expired-session' }, process.env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256', subject: first.body.user.id, issuer: 'makesense-equity-ai',
    audience: 'makesense-equity-ai-web', expiresIn: -1,
  })
  assert.equal((await request('/api/reports', { accessToken: expiredJwt })).status, 401)

  const generated = await request('/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'HDFCBANK', financialYear: 2026, theme: 'dark' }),
    ...owner,
  })
  assert.equal(generated.status, 200, await generated.clone().text())
  assert.match(generated.headers.get('content-type'), /application\/pdf/)
  const reportId = generated.headers.get('x-report-id')
  assert.ok(reportId)
  assert.match(Buffer.from(await generated.arrayBuffer()).toString('ascii', 0, 4), /%PDF/)

  const ownerHistory = await request('/api/reports', owner)
  const listed = await ownerHistory.json()
  assert.equal(ownerHistory.status, 200)
  assert.equal(listed.reports.length, 1)
  assert.equal(listed.reports[0].id, reportId)
  assert.equal(listed.reports[0].companySymbol, 'HDFCBANK')
  assert.equal('pdf' in listed.reports[0], false)
  assert.equal((await request(`/api/reports/${reportId}`, owner)).status, 200, 'the owner can reopen report metadata')
  const reopenedPdf = await request(`/api/reports/${reportId}/pdf`, owner)
  assert.equal(reopenedPdf.status, 200, 'the owner can reopen the stored PDF after generation')
  assert.match(Buffer.from(await reopenedPdf.arrayBuffer()).toString('ascii', 0, 4), /%PDF/)

  const b = await signUp(`reader-${suffix}@example.test`)
  assert.equal(b.response.status, 201)
  const other = { accessToken: b.body.accessToken, cookie: b.cookie }
  assert.deepEqual((await (await request('/api/reports', other)).json()).reports, [])
  for (const path of [`/api/reports/${reportId}`, `/api/reports/${reportId}/pdf`]) {
    assert.equal((await request(path, other)).status, 404, 'other users receive a uniform not-found response')
  }
  const crossUserUpdate = await request(`/api/reports/${reportId}/saved`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ saved: true }), ...other,
  })
  assert.equal(crossUserUpdate.status, 404)

  const markedSaved = await request(`/api/reports/${reportId}/saved`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ saved: true }), ...owner,
  })
  assert.equal(markedSaved.status, 200)
  const savedHistory = await request('/api/reports?saved=true', owner)
  assert.equal((await savedHistory.json()).reports.length, 1)

  const beforeFailureCount = (await (await request('/api/reports', owner)).json()).reports.length
  const workflowFailure = await request('/api/research', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'HDFCBANK', query: 'buy this company', financialYear: 2026 }),
    ...owner,
  })
  assert.equal(workflowFailure.status, 422)
  assert.equal((await (await request('/api/reports', owner)).json()).reports.length, beforeFailureCount)

  const replay = await request('/api/auth/refresh', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', cookie: previousCookie,
  })
  assert.equal(replay.status, 401, 'reuse of a rotated refresh token is rejected')
  assert.equal((await request('/api/reports', owner)).status, 401, 'refresh reuse revokes the whole session')

  const concurrent = await signUp(`parallel-${suffix}@example.test`)
  assert.equal(concurrent.response.status, 201)
  const simultaneous = await Promise.all([1, 2].map(() => request('/api/auth/refresh', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', cookie: concurrent.cookie,
  })))
  assert.deepEqual(simultaneous.map((response) => response.status).sort(), [200, 401], 'only one concurrent refresh can rotate')
  const winner = simultaneous.find((response) => response.status === 200)
  const winnerBody = await winner.json()
  assert.equal((await request('/api/auth/me', { accessToken: winnerBody.accessToken })).status, 401, 'a racing token reuse invalidates the session')

  const relogin = await request('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `owner-${suffix}@example.test`, password }),
  })
  assert.equal(relogin.status, 200)
  const loggedIn = { accessToken: (await relogin.json()).accessToken, cookie: cookieFrom(relogin) }
  const logout = await request('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', ...loggedIn })
  assert.equal(logout.status, 204)
  assert.equal((await request('/api/auth/me', loggedIn)).status, 401, 'logout revokes the session')
})
