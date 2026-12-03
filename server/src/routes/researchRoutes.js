const express = require('express')
const catalog = require('../../fixtures/filingFinancialData.json')
const { getPrisma } = require('../db/prisma')
const { createOptionalAuthenticate } = require('../auth/middleware')

function createResearchRouter({
  runResearchWorkflow = require('../services/researchWorkflow'),
  documentCheckAgent = require('../agents/documentCheckAgent'),
  pdfGenerator = require('../services/pdfGenerator'),
  companyCatalog = catalog,
  prisma = getPrisma,
  optionalAuthenticate = createOptionalAuthenticate({ prisma }),
} = {}) {
  const router = express.Router()

  router.get('/companies', (_req, res) => {
    res.json(Object.entries(companyCatalog).map(([ticker, company]) => ({
      ticker,
      name: company.company,
      bse: company.identity.bseCode,
      listingStatus: company.identity.status,
      years: company.periods.filter(({ facts }) =>
        Number.isFinite(facts.revenue.value) && Number.isFinite(facts.profit.value)
      ).map(({ year }) => year),
    })))
  })

  router.post('/', optionalAuthenticate, async (req, res) => {
    try {
      const inputSymbol = req.body?.symbol
      const inputQuery = req.body?.query
      const financialYear = req.body?.financialYear
      const theme = req.body?.theme
      if (theme !== undefined && theme !== 'light' && theme !== 'dark') {
        return res.status(400).json({ error: 'PDF theme must be light or dark.' })
      }
      if (financialYear !== undefined && (!Number.isInteger(financialYear) || financialYear < 1900 || financialYear > 2100)) {
        return res.status(400).json({ error: 'Financial year must be a four-digit ending year.' })
      }
      if (inputSymbol !== undefined && typeof inputSymbol !== 'string') {
        return res.status(400).json({ error: 'Company symbol must be text' })
      }
      if (inputQuery !== undefined && typeof inputQuery !== 'string') {
        return res.status(400).json({ error: 'Research query must be text' })
      }
      const symbol = (inputSymbol || '').trim().toUpperCase()
      if (symbol && !/^[A-Z0-9.-]{1,20}$/.test(symbol)) {
        return res.status(400).json({ error: 'Company symbol contains invalid characters.' })
      }
      if (symbol !== 'DEMO' && companyCatalog[symbol] && !req.auth) {
        return res.status(401).json({ error: 'Sign in to generate a private filing-backed report.' })
      }
      const result = await runResearchWorkflow({ symbol, query: inputQuery || '', financialYear })
      if (result.status !== 'success') {
        const message = result.error || 'Research request could not be completed.'
        const status = message.includes('unavailable in fixture') ? 404
          : message.includes('required') || message.includes('invalid') || message.includes('long') ? 400 : 422
        return res.status(status).json({ stage: result.intent || 'research', error: message, findings: result.findings || [] })
      }

      const report = result.report
      const check = documentCheckAgent(report, result.evidence || [])
      if (check.status !== 'pass') {
        return res.status(422).json({ stage: 'document_check', findings: check.findings })
      }
      const pdf = await pdfGenerator(report, theme)
      const label = report.symbol === 'DEMO' ? 'SAMPLE' : report.symbol
      const endingYear = report.periods?.at(-1)?.year || financialYear
      const name = endingYear ? `${label}-FY${endingYear}` : label
      const suffix = theme ? '-' + theme : ''
      const filename = `${name}-equity-research${suffix}.pdf`
      if (report.symbol !== 'DEMO') {
        try {
          const db = typeof prisma === 'function' ? prisma() : prisma
          const saved = await db.report.create({
            data: {
              userId: req.auth.userId,
              companySymbol: report.symbol,
              fiscalYear: endingYear,
              reportingBasis: report.reportingBasis || 'consolidated',
              pdfTheme: theme || 'dark',
              filename,
              pdf: Buffer.from(pdf),
            },
            select: { id: true },
          })
          res.set('X-Report-Id', saved.id)
          res.set('Cache-Control', 'private, no-store')
        } catch {
          console.error('Report persistence failed')
          return res.status(503).json({ error: 'The report could not be saved to your account.' })
        }
      }
      return res.attachment(filename).type('application/pdf').send(pdf)
    } catch (error) {
      console.error('Research request failed:', error?.name || 'Error')
      return res.status(503).json({ error: 'Research workflow is temporarily unavailable.' })
    }
  })

  return router
}

const router = createResearchRouter()
router.createResearchRouter = createResearchRouter
module.exports = router
