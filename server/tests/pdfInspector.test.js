const assert = require('node:assert/strict')
const { test } = require('node:test')
const pdfInspector = require('../src/services/pdfInspector')

function fixture() {
  const evidence = [2025, 2026].map(year => ({
    id: `TCS:${year}:revenue`,
    company_id: 'TCS',
    financial_year: year,
    reporting_basis: 'consolidated',
    value: year === 2025 ? 255324 : 267021,
    unit: 'INR crore',
    source_url: 'https://issuer.example/annual-report.pdf',
    locator: `Revenue, FY${year}`,
  }))
  return {
    evidence,
    report: {
      symbol: 'TCS', company: 'Tata Consultancy Services', source: 'Audited filing',
      currency: 'INR', unit: 'crore', reportingBasis: 'consolidated', synthetic: false,
      years: [2025, 2026], overview: 'Business overview.',
      periods: [
        { year: 2025, revenue: 255324, profit: 48797 },
        { year: 2026, revenue: 267021, profit: 49454,
          facts: {
            revenue: { sourceUrl: 'https://issuer.example/annual-report.pdf', locator: 'Revenue' },
            profit: { sourceUrl: 'https://issuer.example/annual-report.pdf', locator: 'Net profit' },
          } },
      ],
      metrics: {
        revenueGrowth: 4.58, profitGrowth: 1.35, profitMargin: 18.52,
        debtToEquity: null, revenueTwoYear: null, profitTwoYear: null,
      },
      aiNarrative: {
        takeaway: 'Revenue increased in FY2026.',
        evidenceIds: evidence.map(item => item.id),
        citations: evidence.map(item => ({
          id: item.id, financialYear: item.financial_year,
          sourceUrl: item.source_url, locator: item.locator,
        })),
      },
    },
  }
}

test('document check permits a correctly cited, same-company AI takeaway', () => {
  const { report, evidence } = fixture()
  assert.deepEqual(pdfInspector(report, evidence), [])
})

test('document check blocks AI text with missing citations', () => {
  const { report } = fixture()
  report.aiNarrative.evidenceIds = []
  report.aiNarrative.citations = []
  assert.ok(pdfInspector(report, []).some(finding => /missing citations/i.test(finding)))
})

test('document check blocks mixed-company citation metadata', () => {
  const { report, evidence } = fixture()
  evidence[0].company_id = 'HDFCBANK'
  assert.ok(pdfInspector(report, evidence).some(finding => /another company/i.test(finding)))
})

test('document check blocks citation links that differ from the evidence source', () => {
  const { report, evidence } = fixture()
  report.aiNarrative.citations[0].sourceUrl = 'https://elsewhere.example/wrong.pdf'
  assert.ok(pdfInspector(report, evidence).some(finding => /metadata does not match its source/i.test(finding)))
})

test('document check fails safely on a malformed report object', () => {
  assert.deepEqual(pdfInspector(null), ['Report must be a structured object'])
})
