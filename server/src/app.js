const express = require('express')
const researchRoutes = require('./routes/researchRoutes')

const app = express()
app.use(express.json())
app.use('/research', researchRoutes)

if (require.main === module) {
  const port = process.env.PORT || 3000
  app.listen(port, () => console.log(`MakeSENSE server listening on port ${port}`))
}

module.exports = app
