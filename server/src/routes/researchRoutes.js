const express = require('express')
const researchAgent = require('../agents/researchAgent')
const calculationAgent = require('../agents/calculationAgent')
const verificationAgent = require('../agents/verificationAgent')
const documentCheckAgent = require('../agents/documentCheckAgent')
const pdfGenerator = require('../services/pdfGenerator')

const router = express.Router()

router.post('/', async (req, res) => {
  const input = req.body?.symbol
  const symbol = typeof input === 'string' ? input.trim().toUpperCase() : ''
  if (!symbol) return res.status(400).json({ error: 'A company symbol is required' })

  const research = researchAgent(symbol)
  if (!research) return res.status(404).json({ error: 'Company unavailable in fixture data' })

  const metrics = calculationAgent(research)
  const findings = verificationAgent(research, metrics)
  if (findings.length) return res.status(422).json({ stage: 'verification', findings })

  const { periods, ...company } = research
  const report = { ...company, periods, years: periods.map(period => period.year), metrics }
  const check = documentCheckAgent(report)
  if (check.status !== 'pass') {
    return res.status(422).json({ stage: 'document_check', findings: check.findings })
  }

  const pdf = await pdfGenerator(report)
  return res.attachment(`${symbol}-equity-research.pdf`).type('application/pdf').send(pdf)
})

module.exports = router
