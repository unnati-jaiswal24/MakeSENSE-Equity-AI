const assert = require('node:assert/strict')
const express = require('express')
const { afterEach, test } = require('node:test')
const routes = require('../src/routes/researchRoutes')

const servers = new Set()

async function requestWith({ runResearchWorkflow, documentCheckAgent, pdfGenerator, prisma = { report: { create: async () => ({ id: 'report-1' }) } }, optionalAuthenticate = (req, _res, next) => { req.auth = { userId: 'user-1' }; next() }, }, body = { symbol: 'TCS', financialYear: 2026 }) {
  const app = express()
  app.use(express.json({ limit: '8kb' }))
  app.use('/research', routes.createResearchRouter({
    runResearchWorkflow,
    documentCheckAgent,
    pdfGenerator,
    prisma,
    optionalAuthenticate,
    companyCatalog: {},
  }))
  const server = app.listen(0, '127.0.0.1')
  servers.add(server)
  await new Promise(resolve => server.once('listening', resolve))
  try {
    return await fetch(`http://127.0.0.1:${server.address().port}/research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    servers.delete(server)
  }
}

afterEach(async () => {
  await Promise.all([...servers].map(server => new Promise(resolve => server.close(resolve))))
  servers.clear()
})

const validResult = { status: 'success', report: { symbol: 'TCS' }, evidence: [] }
const passedCheck = () => ({ status: 'pass', findings: [] })

test('workflow failure returns a safe error and no partial PDF', async (context) => {
  const logged = []
  context.mock.method(console, 'error', (...args) => logged.push(args))
  const response = await requestWith({
    runResearchWorkflow: async () => { throw new Error('secret-provider-key raw response') },
    documentCheckAgent: passedCheck,
    pdfGenerator: async () => Buffer.from('%PDF-1.4'),
  })
  assert.equal(response.status, 503)
  const body = await response.json()
  assert.equal(body.error, 'Research workflow is temporarily unavailable.')
  assert.doesNotMatch(JSON.stringify(body), /secret-provider-key|raw response/)
  assert.doesNotMatch(JSON.stringify(logged), /secret-provider-key|raw response/)
})

test('PDF renderer failure returns a safe error and no attachment', async (context) => {
  const logged = []
  context.mock.method(console, 'error', (...args) => logged.push(args))
  const response = await requestWith({
    runResearchWorkflow: async () => validResult,
    documentCheckAgent: passedCheck,
    pdfGenerator: async () => { throw new Error('secret-provider-key render failure') },
  })
  assert.equal(response.status, 503)
  assert.match(response.headers.get('content-type'), /application\/json/)
  const body = await response.json()
  assert.equal(body.error, 'Research workflow is temporarily unavailable.')
  assert.doesNotMatch(JSON.stringify(body), /secret-provider-key|render failure/)
  assert.doesNotMatch(JSON.stringify(logged), /secret-provider-key|render failure/)
})

test('document-check rejection blocks PDF rendering', async () => {
  let rendered = false
  const response = await requestWith({
    runResearchWorkflow: async () => validResult,
    documentCheckAgent: () => ({ status: 'blocked', findings: ['Missing citation'] }),
    pdfGenerator: async () => { rendered = true; return Buffer.from('%PDF-1.4') },
  })
  assert.equal(response.status, 422)
  assert.equal((await response.json()).stage, 'document_check')
  assert.equal(rendered, false)
})

test('report persistence failure returns no PDF attachment', async () => {
  const response = await requestWith({
    runResearchWorkflow: async () => ({
      status: 'success',
      report: { symbol: 'TCS', periods: [{ year: 2026 }], reportingBasis: 'consolidated' },
      evidence: [],
    }),
    documentCheckAgent: passedCheck,
    pdfGenerator: async () => Buffer.from('%PDF-1.4'),
    prisma: { report: { create: async () => { throw new Error('database unavailable') } } },
  })
  assert.equal(response.status, 503)
  assert.match(response.headers.get('content-type'), /application\/json/)
  assert.equal((await response.json()).error, 'The report could not be saved to your account.')
})
