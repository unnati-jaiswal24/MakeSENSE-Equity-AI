import { companies } from './researchService'

// Fictional scenarios for UI demonstration. These are not quotes or filings.
const scenarios = [
  { ticker: 'HDFCBANK', mark: 'HDFC', price: 1420.50, previousClose: 1400, marketCap: 1080000, profit: 41200, revenue: [146000, 162000, 179000] },
  { ticker: 'RELIANCE', mark: 'RIL', price: 1188.25, previousClose: 1200, marketCap: 1610000, profit: 68500, revenue: [720000, 776000, 821000] },
  { ticker: 'TCS', mark: 'TCS', price: 3485.75, previousClose: 3440, marketCap: 1260000, profit: 44700, revenue: [190000, 209000, 227000] },
]

export const showcaseData = scenarios.map(({ ticker, revenue, ...sample }) => ({
  ...sample,
  company: companies.find((company) => company.ticker === ticker),
  date: '2025-03-31',
  series: revenue.map((income, index) => ({ year: 'FY' + (23 + index), income })),
}))
