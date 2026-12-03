const express = require('express')
const path = require('node:path')
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true })

const securityHeaders = require('./middleware/security')
const researchRoutes = require('./routes/researchRoutes')
const { createAuthRouter } = require('./auth/routes')
const { createReportRouter } = require('./routes/reportRoutes')

const app = express()
app.disable('x-powered-by')
app.use(securityHeaders)
app.use(express.json({ limit: '8kb', strict: true }))

app.use('/api/auth', createAuthRouter())
app.use('/api/reports', createReportRouter())
app.use(['/research', '/api/research'], researchRoutes)

if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(__dirname, '../../client/dist')
  app.use(express.static(clientDist))

  // Let React Router handle direct visits to pages like /signup.
  app.get(/^(?!\/api(?:\/|$)).*$/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' })
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' })
  }
  console.error('Unhandled API error:', error?.name || 'Error')
  return res.status(500).json({ error: 'The request could not be completed.' })
})

if (require.main === module) {
  const port = Number(process.env.PORT || 3000)
  app.listen(port, '0.0.0.0', () => {
    console.log(`MakeSENSE server listening on port ${port}`)
  })
}

module.exports = app