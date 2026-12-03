export const companies = [
  {
    name: 'HDFC Bank',
    ticker: 'HDFCBANK',
    bse: '500180',
    industry: 'Banking',
    description: 'Private-sector banking, lending and financial services.',
  },
  {
    name: 'Reliance Industries',
    ticker: 'RELIANCE',
    bse: '500325',
    industry: 'Diversified',
    description:
      'Energy, retail and digital services across multiple businesses.',
  },
  {
    name: 'TCS',
    ticker: 'TCS',
    bse: '532540',
    industry: 'IT services',
    description:
      'Technology consulting and business solutions for global clients.',
  },
  {
    name: 'Infosys',
    ticker: 'INFY',
    bse: '500209',
    industry: 'IT services',
    description: 'Digital services, consulting and technology outsourcing.',
  },
  {
    name: 'ICICI Bank',
    ticker: 'ICICIBANK',
    bse: '532174',
    industry: 'Banking',
    description: 'Retail and corporate banking across India.',
  },
  {
    name: 'State Bank of India',
    ticker: 'SBIN',
    bse: '500112',
    industry: 'Banking',
    description: 'Public-sector banking serving individuals and businesses.',
  },
]

export const demoSeries = [
  { year: 'FY22', income: 68, profit: 10 },
  { year: 'FY23', income: 85, profit: 13 },
  { year: 'FY24', income: 100, profit: 15 },
  { year: 'FY25', income: 120, profit: 18 },
]

export const stages = [
  'Planning Research',
  'Retrieving Financial Documents',
  'Data Normalization',
  'Financial Analysis',
  'Competitor Analysis',
  'Research & Risk Analysis',
  'Verification',
  'Document Check',
  'Report Generation',
]

function searchableCompanyFields(company) {
  return [company.name, company.ticker, company.bse].filter(Boolean)
}

export function findCompanies(query, catalog = companies) {
  const term = query.trim().toLowerCase()
  return catalog.filter((company) =>
    searchableCompanyFields(company).some((value) => value.toLowerCase().includes(term)),
  )
}

export function resolveCompany(query, catalog) {
  const term = query.trim().toLowerCase()
  if (!term) return null
  const matches = findCompanies(term, catalog)
  return matches.length === 1 ? matches[0] : matches.find((company) =>
    searchableCompanyFields(company).some((value) => value.toLowerCase() === term),
  )
}

export function mergeCompanyCatalog(filings) {
  const filingTickers = new Set(filings.map(({ ticker }) => ticker))
  return [...filings, ...companies.filter(({ ticker }) => !filingTickers.has(ticker))]
}

const reportsKey = 'makesense-demo-reports'
const savedKey = 'makesense-saved-reports'

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export const researchService = {
  listReports: () => read(reportsKey),
  getReport: (id) => read(reportsKey).find((report) => report.id === id),
  listSaved: () => read(savedKey),
  toggleSaved(id) {
    const current = read(savedKey)
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]
    localStorage.setItem(savedKey, JSON.stringify(next))
    return next
  },
  createPreview({ ticker, year, basis, competitors }) {
    const company = companies.find((item) => item.ticker === ticker)
    if (!company) throw new Error('Select a company to continue.')
    const report = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      company,
      year,
      basis,
      competitors,
      mode: 'demo',
      verification: null,
      sources: [],
      pdfUrl: null,
    }
    localStorage.setItem(
      reportsKey,
      JSON.stringify([report, ...read(reportsKey)]),
    )
    return report
  },
  async downloadPdf(report) {
    if (!report.pdfUrl || report.verification?.status !== 'approved') {
      throw new Error('PDF download is unavailable for sample reports.')
    }
    const response = await fetch(report.pdfUrl)
    if (!response.ok) throw new Error('The report could not be downloaded.')
    return response.blob()
  },
}
