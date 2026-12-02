const express = require('express')
const researchRoutes = require('./routes/researchRoutes')

const app = express()
app.use(express.json({ limit: '8kb', strict: true }))
app.use(['/research', '/api/research'], researchRoutes)
app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' })
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' })
  }
  console.error('Unhandled API error:', error.message)
  return res.status(500).json({ error: 'The request could not be completed.' })
})

if (require.main === module) {
  const port = process.env.PORT || 3000
  app.listen(port, () => console.log(`MakeSENSE server listening on port ${port}`))
}

module.exports = app
