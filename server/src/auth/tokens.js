const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')

const ACCESS_TTL_SECONDS = 10 * 60
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000
const REFRESH_COOKIE = 'makesense_refresh'
const ISSUER = process.env.JWT_ISSUER || 'makesense-equity-ai'
const AUDIENCE = process.env.JWT_AUDIENCE || 'makesense-equity-ai-web'

function secret() {
  const value = process.env.JWT_ACCESS_SECRET
  if (!value || Buffer.byteLength(value) < 32 || /replace-with|change-me|example-secret/i.test(value)) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 bytes.')
  }
  return value
}

function newRefreshToken() {
  return crypto.randomBytes(48).toString('base64url')
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function signAccessToken({ userId, sessionId }) {
  return jwt.sign({ sid: sessionId }, secret(), {
    algorithm: 'HS256',
    subject: userId,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: ACCESS_TTL_SECONDS,
  })
}

function verifyAccessToken(token) {
  const payload = jwt.verify(token, secret(), {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
  })
  if (!payload || typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
    throw new Error('Invalid access token claims.')
  }
  return { userId: payload.sub, sessionId: payload.sid }
}

function refreshExpiry(from = new Date()) {
  return new Date(from.getTime() + REFRESH_TTL_MS)
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TTL_MS,
  }
}

function readRefreshCookie(req) {
  const header = req.headers.cookie || ''
  for (const part of header.split(';')) {
    const [name, ...value] = part.trim().split('=')
    if (name === REFRESH_COOKIE) return value.join('=')
  }
  return ''
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, cookieOptions())
}

function clearRefreshCookie(res) {
  const { maxAge: _maxAge, ...options } = cookieOptions()
  res.clearCookie(REFRESH_COOKIE, options)
}

module.exports = {
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  AUDIENCE,
  ISSUER,
  clearRefreshCookie,
  hashRefreshToken,
  newRefreshToken,
  readRefreshCookie,
  refreshExpiry,
  secret,
  setRefreshCookie,
  signAccessToken,
  verifyAccessToken,
}
