const assert = require('node:assert/strict')
const { test } = require('node:test')
const pdfGenerator = require('../src/services/pdfGenerator')

test('AI citation labels and filing links remain on a single A4 page', async () => {
  const report = {
    symbol: 'TCS', company: 'Tata Consultancy Services', industry: 'IT Services', sector: 'technology',
    source: 'Audited issuer filing', synthetic: false, reportingBasis: 'consolidated', currency: 'INR', unit: 'crore',
    overview: 'The company provides IT services.', incomeLabel: 'Revenue', profitLabel: 'Net profit',
    periods: [
      { year: 2025, revenue: 255324, profit: 48797, borrowings: null,
        facts: { revenue: { sourceUrl: 'https://issuer.example/fy25.pdf' } } },
      { year: 2026, revenue: 267021, profit: 49454, borrowings: null, comparisonBreak: false,
        facts: {
          revenue: { sourceUrl: 'https://issuer.example/fy26.pdf' },
          profit: { sourceUrl: 'https://issuer.example/fy26.pdf' },
        } },
    ],
    metrics: {
      revenueGrowth: 4.58, profitGrowth: 1.35, profitMargin: 18.52, debtToEquity: null,
      revenueTwoYear: null, profitTwoYear: null,
    },
    aiNarrative: {
      takeaway: 'Revenue increased in FY2026.', evidenceIds: ['TCS:2025:revenue', 'TCS:2026:revenue'],
      citations: [
        { id: 'TCS:2025:revenue', metric: 'revenue', financialYear: 2025, sourceUrl: 'https://issuer.example/fy25.pdf' },
        { id: 'TCS:2026:revenue', metric: 'revenue', financialYear: 2026, sourceUrl: 'https://issuer.example/fy26.pdf' },
      ],
    },
  }
  const pdf = await pdfGenerator(report, 'light')
  const content = pdf.toString('latin1')
  assert.equal((content.match(/\/Type\s*\/Page\b/g) || []).length, 1)
  assert.match(content, /\/MediaBox\s*\[0 0 595\.28 841\.89\]/)
  assert.ok((content.match(/\/Subtype\s*\/Link/g) || []).length >= 4)
})
