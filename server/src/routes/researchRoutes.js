const express = require('express')
const runResearchWorkflow = require('../services/researchWorkflow')
const documentCheckAgent = require('../agents/documentCheckAgent')
const pdfGenerator = require('../services/pdfGenerator')

const router = express.Router()
const catalog = require('../../fixtures/filingFinancialData.json')

router.get('/companies', (_req, res) => {
  res.json(Object.entries(catalog).map(([ticker, company]) => ({
    ticker,
    name: company.company,
    bse: company.identity.bseCode,
    listingStatus: company.identity.status,
    years: company.periods.filter(({ facts }) =>
      Number.isFinite(facts.revenue.value) && Number.isFinite(facts.profit.value)
    ).map(({ year }) => year),
  })))
})

router.post('/', async (req, res) => {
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
    const result = await runResearchWorkflow({ symbol, query: inputQuery || '', financialYear })
    if (result.status !== 'success') {
      const message = result.error || 'Research request could not be completed.'
      const status = message.includes('unavailable in fixture') ? 404
        : message.includes('required') || message.includes('invalid') || message.includes('long') ? 400 : 422
      return res.status(status).json({ stage: result.intent || 'research', error: message, findings: result.findings || [] })
    }

    const report = result.report
    const check = documentCheckAgent(report)
    if (check.status !== 'pass') {
      return res.status(422).json({ stage: 'document_check', findings: check.findings })
    }
    const pdf = await pdfGenerator(report, theme)
    const label = report.symbol === 'DEMO' ? 'SAMPLE' : report.symbol
    const name = financialYear ? `${label}-FY${financialYear}` : label
    const suffix = theme ? '-' + theme : ''
    return res.attachment(`${name}-equity-research${suffix}.pdf`).type('application/pdf').send(pdf)
  } catch (error) {
    console.error('Research request failed:', error.message)
    return res.status(503).json({ error: 'Research workflow is temporarily unavailable.' })
  }
})

module.exports = router
