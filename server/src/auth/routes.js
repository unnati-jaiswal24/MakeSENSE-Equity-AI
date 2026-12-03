const express = require('express')
const bcrypt = require('bcryptjs')
const { getPrisma } = require('../db/prisma')
const { createAuthenticate } = require('./middleware')
const { createRateLimit } = require('./rateLimit')
const {
  clearRefreshCookie,
  hashRefreshToken,
  newRefreshToken,
  readRefreshCookie,
  refreshExpiry,
  secret,
  setRefreshCookie,
  signAccessToken,
} = require('./tokens')

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const AUTH_ERROR = 'Email or password is incorrect.'
const SAFE_USER_SELECT = { id: true, email: true, createdAt: true }

function currentPrisma(prisma) {
  return typeof prisma === 'function' ? prisma() : prisma
}

function allowedOrigins() {
  return (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean)
}

function trustedOrigin(req) {
  const origin = req.get('origin')
  if (!origin) return false
  return allowedOrigins().includes(origin.replace(/\/$/, ''))
}

function csrfCheck(req, res, next) {
  if (!trustedOrigin(req)) return res.status(403).json({ error: 'Request origin is not allowed.' })
  return next()
}

function validateCredentials(body) {
  if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') {
    return { error: 'Enter a valid email and password.' }
  }
  const email = body.email.trim().toLowerCase()
  if (email.length > 254 || !EMAIL.test(email)) return { error: 'Enter a valid email address.' }
  if (Buffer.byteLength(body.password, 'utf8') > 72) return { error: 'Password must be 72 bytes or fewer.' }
  if (body.password.length < 10) return { error: 'Password must contain at least 10 characters.' }
  return { email, password: body.password }
}

function authPayload(user, sessionId) {
  return { accessToken: signAccessToken({ userId: user.id, sessionId }), user }
}

async function createSession(prisma, userId) {
  const token = newRefreshToken()
  const expiresAt = refreshExpiry()
  const session = await prisma.session.create({
    data: {
      userId,
      expiresAt,
      refreshTokens: {
        create: { tokenHash: hashRefreshToken(token), expiresAt },
      },
    },
    select: { id: true },
  })
  return { sessionId: session.id, token }
}

function createAuthRouter({ prisma = getPrisma, authenticate = createAuthenticate({ prisma }) } = {}) {
  const router = express.Router()
  const loginLimit = createRateLimit({ limit: 10, windowMs: 15 * 60 * 1000, keyPrefix: 'login' })
  const signupLimit = createRateLimit({ limit: 8, windowMs: 60 * 60 * 1000, keyPrefix: 'signup' })
  const refreshLimit = createRateLimit({ limit: 30, windowMs: 15 * 60 * 1000, keyPrefix: 'refresh' })

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    next()
  })

  router.post('/signup', signupLimit, csrfCheck, async (req, res) => {
    const credentials = validateCredentials(req.body)
    if (credentials.error) return res.status(400).json({ error: credentials.error })
    try {
      secret()
      const db = currentPrisma(prisma)
      const passwordHash = await bcrypt.hash(credentials.password, 12)
      const response = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { email: credentials.email, passwordHash },
          select: SAFE_USER_SELECT,
        })
        const session = await createSession(tx, user.id)
        return { ...authPayload(user, session.sessionId), refreshToken: session.token }
      })
      setRefreshCookie(res, response.refreshToken)
      delete response.refreshToken
      return res.status(201).json(response)
    } catch (error) {
      if (error?.code === 'P2002') return res.status(409).json({ error: 'An account with that email already exists.' })
      return res.status(503).json({ error: 'Account registration is temporarily unavailable.' })
    }
  })

  router.post('/login', loginLimit, csrfCheck, async (req, res) => {
    const credentials = validateCredentials(req.body)
    if (credentials.error) return res.status(400).json({ error: credentials.error })
    try {
      secret()
      const db = currentPrisma(prisma)
      const user = await db.user.findUnique({ where: { email: credentials.email } })
      // Compare a dummy hash for unknown users to reduce account-enumeration timing signals.
      const comparisonHash = user?.passwordHash || '$2a$12$C6UzMDM.H6dfI/f/IKcEe.1gRqfICQmY2Q5S5bVfQAj6.yJfVqN6K'
      const matches = await bcrypt.compare(credentials.password, comparisonHash)
      if (!user || !matches) return res.status(401).json({ error: AUTH_ERROR })
      const safeUser = { id: user.id, email: user.email, createdAt: user.createdAt }
      const session = await createSession(db, user.id)
      setRefreshCookie(res, session.token)
      return res.json(authPayload(safeUser, session.sessionId))
    } catch {
      return res.status(503).json({ error: 'Sign-in is temporarily unavailable.' })
    }
  })

  router.post('/refresh', refreshLimit, csrfCheck, async (req, res) => {
    let rawToken = readRefreshCookie(req)
    if (!rawToken) return res.status(401).json({ error: 'Session has expired. Sign in again.' })
    try {
      secret()
      const db = currentPrisma(prisma)
      const tokenHash = hashRefreshToken(rawToken)
      const current = await db.sessionRefreshToken.findUnique({
        where: { tokenHash },
        include: { session: { include: { user: { select: SAFE_USER_SELECT } } } },
      })
      if (!current) {
        clearRefreshCookie(res)
        return res.status(401).json({ error: 'Session has expired. Sign in again.' })
      }
      const now = new Date()
      const sessionActive = !current.session.revokedAt && current.session.expiresAt > now
      if (current.usedAt || !sessionActive || current.expiresAt <= now) {
        if (current.usedAt) {
          await db.session.updateMany({
            where: { id: current.sessionId, revokedAt: null },
            data: { revokedAt: now },
          })
        }
        clearRefreshCookie(res)
        return res.status(401).json({ error: 'Session has expired. Sign in again.' })
      }

      rawToken = newRefreshToken()
      const nextExpiry = refreshExpiry(now)
      const rotated = await db.$transaction(async (tx) => {
        const claimed = await tx.sessionRefreshToken.updateMany({
          where: { id: current.id, usedAt: null },
          data: { usedAt: now },
        })
        if (claimed.count !== 1) {
          await tx.session.updateMany({
            where: { id: current.sessionId, revokedAt: null },
            data: { revokedAt: now },
          })
          return false
        }
        await tx.sessionRefreshToken.create({
          data: {
            sessionId: current.sessionId,
            tokenHash: hashRefreshToken(rawToken),
            expiresAt: nextExpiry,
          },
        })
        return true
      })
      if (!rotated) {
        clearRefreshCookie(res)
        return res.status(401).json({ error: 'Session has expired. Sign in again.' })
      }
      setRefreshCookie(res, rawToken)
      return res.json(authPayload(current.session.user, current.sessionId))
    } catch {
      clearRefreshCookie(res)
      return res.status(503).json({ error: 'Session renewal is temporarily unavailable.' })
    }
  })

  router.get('/me', authenticate, async (req, res) => {
    try {
      const db = currentPrisma(prisma)
      const user = await db.user.findUnique({ where: { id: req.auth.userId }, select: SAFE_USER_SELECT })
      if (!user) return res.status(401).json({ error: 'Authentication is required.' })
      return res.json({ user })
    } catch {
      return res.status(503).json({ error: 'Account details are temporarily unavailable.' })
    }
  })

  router.post('/logout', csrfCheck, authenticate, async (req, res) => {
    try {
      const db = currentPrisma(prisma)
      await db.session.updateMany({
        where: { id: req.auth.sessionId, userId: req.auth.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      clearRefreshCookie(res)
      return res.status(204).end()
    } catch {
      clearRefreshCookie(res)
      return res.status(503).json({ error: 'Sign-out is temporarily unavailable.' })
    }
  })

  return router
}

module.exports = { createAuthRouter, trustedOrigin, validateCredentials }
