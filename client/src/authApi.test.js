import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { authFetch, clearAccessToken, signIn } from './authApi.js'

afterEach(() => clearAccessToken())

test('sign-in keeps the access token in memory and authenticated API calls use it', async (context) => {
  let calls = 0
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    calls += 1
    assert.equal(options.credentials, 'include')
    if (url === '/api/auth/login') {
      assert.equal(options.method, 'POST')
      return new Response(JSON.stringify({ accessToken: 'access-token-for-test', user: { id: 'u1' } }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      })
    }
    assert.equal(url, '/api/reports')
    assert.equal(options.headers.get('Authorization'), 'Bearer access-token-for-test')
    return new Response(JSON.stringify({ reports: [] }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    })
  })

  await signIn({ email: 'user@example.test', password: 'long-password' })
  const response = await authFetch('/api/reports')
  assert.equal(response.status, 200)
  assert.equal(calls, 2)
})
