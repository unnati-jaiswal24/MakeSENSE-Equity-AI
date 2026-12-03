const { getPrisma } = require('../db/prisma')
const { verifyAccessToken } = require('./tokens')

function createAuthenticate({ prisma = getPrisma } = {}) {
  return async function authenticate(req, res, next) {
    const header = req.get('authorization') || ''
    const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(header)
    if (!match) return res.status(401).json({ error: 'Authentication is required.' })
    try {
      const claims = verifyAccessToken(match[1])
      const db = typeof prisma === 'function' ? prisma() : prisma
      const session = await db.session.findFirst({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, userId: true },
      })
      if (!session) return res.status(401).json({ error: 'Authentication is required.' })
      req.auth = { userId: session.userId, sessionId: session.id }
      return next()
    } catch {
      return res.status(401).json({ error: 'Authentication is required.' })
    }
  }
}

function createOptionalAuthenticate(options) {
  const authenticate = createAuthenticate(options)
  return async (req, res, next) => {
    if (!req.get('authorization')) return next()
    return authenticate(req, res, next)
  }
}

module.exports = { createAuthenticate, createOptionalAuthenticate }
