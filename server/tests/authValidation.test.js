const assert = require('node:assert/strict')
const { test } = require('node:test')
const { validateCredentials } = require('../src/auth/routes')

test('auth validation trims and normalizes email before database lookup', () => {
  assert.deepEqual(validateCredentials({ email: ' User@Example.test ', password: 'long-password' }), {
    email: 'user@example.test', password: 'long-password',
  })
})

test('auth validation bounds email and bcrypt input size', () => {
  assert.match(validateCredentials({ email: 'invalid', password: 'long-password' }).error, /email/i)
  assert.match(validateCredentials({ email: 'valid@example.test', password: 'short' }).error, /10 characters/i)
  assert.match(validateCredentials({ email: 'valid@example.test', password: 'é'.repeat(37) }).error, /72 bytes/i)
})
