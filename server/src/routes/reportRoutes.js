const express = require('express')
const catalog = require('../../fixtures/filingFinancialData.json')
const { getPrisma } = require('../db/prisma')
const { createAuthenticate } = require('../auth/middleware')

function reportDto(report) {
  const company = catalog[report.companySymbol]
  return {
    id: report.id,
    companySymbol: report.companySymbol,
    companyName: company?.company || report.companySymbol,
    fiscalYear: report.fiscalYear,
    reportingBasis: report.reportingBasis,
    pdfTheme: report.pdfTheme,
    filename: report.filename,
    savedAt: report.savedAt,
    createdAt: report.createdAt,
  }
}

function createReportRouter({ prisma = getPrisma, authenticate = createAuthenticate({ prisma }) } = {}) {
  const router = express.Router()
  const db = () => typeof prisma === 'function' ? prisma() : prisma

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    next()
  })
  router.use(authenticate)

  router.get('/', async (req, res) => {
    try {
      const onlySaved = req.query.saved === 'true'
      const reports = await db().report.findMany({
        where: { userId: req.auth.userId, ...(onlySaved ? { savedAt: { not: null } } : {}) },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, companySymbol: true, fiscalYear: true, reportingBasis: true,
          pdfTheme: true, filename: true, savedAt: true, createdAt: true,
        },
      })
      return res.json({ reports: reports.map(reportDto) })
    } catch {
      return res.status(503).json({ error: 'Report history is temporarily unavailable.' })
    }
  })

  router.get('/:id', async (req, res) => {
    try {
      const report = await db().report.findFirst({
        where: { id: req.params.id, userId: req.auth.userId },
        select: {
          id: true, companySymbol: true, fiscalYear: true, reportingBasis: true,
          pdfTheme: true, filename: true, savedAt: true, createdAt: true,
        },
      })
      if (!report) return res.status(404).json({ error: 'Report not found.' })
      return res.json({ report: reportDto(report) })
    } catch {
      return res.status(503).json({ error: 'Report details are temporarily unavailable.' })
    }
  })

  router.get('/:id/pdf', async (req, res) => {
    try {
      const report = await db().report.findFirst({
        where: { id: req.params.id, userId: req.auth.userId },
        select: { filename: true, pdf: true },
      })
      if (!report) return res.status(404).json({ error: 'Report not found.' })
      res.set({
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `attachment; filename="${report.filename.replace(/[\\"\r\n]/g, '_')}"`,
      })
      return res.type('application/pdf').send(Buffer.from(report.pdf))
    } catch {
      return res.status(503).json({ error: 'Report download is temporarily unavailable.' })
    }
  })

  router.patch('/:id/saved', async (req, res) => {
    if (typeof req.body?.saved !== 'boolean') {
      return res.status(400).json({ error: 'Saved must be true or false.' })
    }
    try {
      const savedAt = req.body.saved ? new Date() : null
      const result = await db().report.updateMany({
        where: { id: req.params.id, userId: req.auth.userId },
        data: { savedAt },
      })
      if (!result.count) return res.status(404).json({ error: 'Report not found.' })
      const report = await db().report.findFirst({
        where: { id: req.params.id, userId: req.auth.userId },
        select: {
          id: true, companySymbol: true, fiscalYear: true, reportingBasis: true,
          pdfTheme: true, filename: true, savedAt: true, createdAt: true,
        },
      })
      return res.json({ report: reportDto(report) })
    } catch {
      return res.status(503).json({ error: 'Report could not be updated.' })
    }
  })

  return router
}

module.exports = { createReportRouter, reportDto }
