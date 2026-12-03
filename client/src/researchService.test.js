import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findCompanies, mergeCompanyCatalog, researchService, resolveCompany } from './researchService.js'

test('finds companies by full or partial company name', () => {
  assert.deepEqual(findCompanies('hdfc').map(({ ticker }) => ticker), ['HDFCBANK'])
  assert.deepEqual(findCompanies('reliance industries').map(({ ticker }) => ticker), ['RELIANCE'])
})

test('finds companies by NSE ticker or BSE code', () => {
  assert.deepEqual(findCompanies('infy').map(({ ticker }) => ticker), ['INFY'])
  assert.deepEqual(findCompanies('500180').map(({ ticker }) => ticker), ['HDFCBANK'])
})

test('returns no matches for an unknown company', () => {
  assert.deepEqual(findCompanies('no such company'), [])
})

test('the filing catalog takes precedence and retains local previews', () => {
  const hdfc = { ticker: 'HDFCBANK', name: 'HDFC Bank Limited', bse: '500180', years: [2024, 2025, 2026] }
  const nse = { ticker: 'NSE-INDIA', name: 'National Stock Exchange of India Limited', years: [2024, 2025, 2026] }
  const catalog = mergeCompanyCatalog([hdfc, nse])

  assert.deepEqual(findCompanies('500180', catalog), [hdfc])
  assert.deepEqual(findCompanies('national stock exchange', catalog), [nse])
  assert.equal(resolveCompany(' NSE-INDIA ', catalog), nse)
  assert.equal(resolveCompany('INFY', catalog).name, 'Infosys')
})

test('company resolution handles ambiguous input and companies without a BSE code', () => {
  const nse = { ticker: 'NSE-INDIA', name: 'National Stock Exchange of India Limited' }
  const catalog = mergeCompanyCatalog([nse])
  assert.equal(resolveCompany('', catalog), null)
  assert.equal(resolveCompany('bank', catalog), undefined)
  assert.equal(resolveCompany('hdfcbank', catalog).ticker, 'HDFCBANK')
})

test('creates a dated local demo preview without claiming backend verification', (context) => {
  const values = new Map()
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  context.after(() => {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
    else delete globalThis.localStorage
  })
  const report = researchService.createPreview({
    ticker: 'HDFCBANK',
    year: 'FY 2024–25',
    basis: 'Consolidated',
    competitors: [],
  })
  assert.equal(report.mode, 'demo')
  assert.ok(Number.isFinite(Date.parse(report.createdAt)))
  assert.equal(report.verification, null)
  assert.equal(report.pdfUrl, null)
  assert.equal(researchService.listReports()[0].id, report.id)
})
