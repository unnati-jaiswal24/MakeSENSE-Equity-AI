const buckets = new Map()

function createRateLimit({ limit, windowMs, keyPrefix }) {
  return (req, res, next) => {
    const now = Date.now()
    const key = `${keyPrefix}:${req.ip || req.socket.remoteAddress || 'unknown'}`
    let bucket = buckets.get(key)
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs }
      buckets.set(key, bucket)
    }
    bucket.count += 1
    if (bucket.count > limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))))
      return res.status(429).json({ error: 'Too many authentication attempts. Try again later.' })
    }
    if (buckets.size > 5000) {
      for (const [entry, value] of buckets) if (value.resetAt <= now) buckets.delete(entry)
    }
    return next()
  }
}

module.exports = { createRateLimit }
