function configuredOrigins() {
  return (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',').map((value) => value.trim().replace(/\/$/, '')).filter(Boolean)
}

module.exports = function securityHeaders(req, res, next) {
  const origin = req.get('origin')
  const allowed = configuredOrigins()
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Vary': 'Origin',
  })
  if (origin && !allowed.includes(origin.replace(/\/$/, ''))) {
    return res.status(403).json({ error: 'Request origin is not allowed.' })
  }
  if (origin) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization,Content-Type',
      'Access-Control-Expose-Headers': 'Content-Disposition,X-Report-Id',
    })
  }
  if (req.method === 'OPTIONS') return res.status(204).end()
  return next()
}
