import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findCompanies, researchService } from './researchService.js'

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
