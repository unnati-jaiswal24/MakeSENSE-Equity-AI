const PDFDocument = require('pdfkit')

const ink = '#26213B'
const muted = '#514C65'
const purple = '#63469A'
const lavender = '#EFE7FA'
const surface = '#F7F5FA'
const margin = 48
const width = 499
const amounts = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const money = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function metric(value, suffix) {
  return value === null ? 'Unavailable' : value.toFixed(2) + suffix
}

function text(doc, value, x, y, options = {}) {
  const { bold = false, size = 11, color = ink, width: lineWidth = width } = options
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color)
    .text(value, x, y, { width: lineWidth, lineGap: 3 })
}

function heading(doc, title, subtitle, page) {
  text(doc, 'MakeSENSE / EQUITY RESEARCH', margin, 44, { bold: true, size: 10, color: purple })
  text(doc, 'MOCK DATA', 463, 44, { bold: true, size: 9, width: 80, color: muted })
  text(doc, title, margin, 83, { bold: true, size: 28 })
  text(doc, subtitle, margin, 121, { color: muted })
  doc.moveTo(margin, 786).lineTo(margin + width, 786).stroke('#E5DFED')
  text(doc, 'Fictional company and exchange data', margin, 797, { size: 9, color: muted })
  text(doc, page + ' / 3', 515, 797, { size: 9, width: 32, color: muted })
}

function section(doc, title, y) {
  text(doc, title, margin, y, { bold: true, size: 15 })
}

function card(doc, x, title, value, description) {
  const y = 364
  const cardWidth = 157
  doc.roundedRect(x, y, cardWidth, 125, 10).fill(surface)
  doc.roundedRect(x, y, cardWidth, 76, 10).fill(lavender)
  doc.rect(x, y + 58, cardWidth, 18).fill(lavender)
  text(doc, title, x + 13, y + 14, { bold: true, color: purple, width: 131 })
  text(doc, value, x + 13, y + 37, { bold: true, size: 19, width: 131 })
  text(doc, description, x + 13, y + 85, { size: 10, color: muted, width: 131 })
}

function overviewPage(doc, report) {
  const [previous, current] = report.years
  const { metrics } = report
  heading(doc, report.company, 'A beginner’s guide to the business, numbers and share quotes.', 1)

  section(doc, 'Report details', 166)
  doc.roundedRect(margin, 190, width, 70, 10).fill(surface)
  const fields = [['Company', report.symbol], ['Financial years', 'FY ' + previous + ' / FY ' + current],
    ['Data basis', 'Mock financials']]
  fields.forEach(([label, value], index) => {
    const x = margin + 12 + index * 164
    text(doc, label, x, 203, { bold: true, size: 9, color: purple, width: 146 })
    doc.roundedRect(x, 218, 146, 28, 6).fill('#FFFFFF')
    text(doc, value, x + 8, 227, { width: 130, size: 10 })
  })
  section(doc, 'What does this company do?', 282)
  text(doc, report.overview, margin, 306, { color: muted })
  section(doc, 'FY ' + current + ' at a glance', 340)
  card(doc, 48, 'Revenue growth', metric(metrics.revenueGrowth, '%'), 'How much sales changed from the previous year.')
  card(doc, 219, 'Net profit margin', metric(metrics.profitMargin, '%'), 'Profit the company kept for every INR 100 in sales.')
  card(doc, 390, 'Debt-to-equity', metric(metrics.debtToEquity, 'x'), 'Debt for every INR 1 of shareholders’ equity.')

  section(doc, 'One company, two exchanges', 522)
  text(doc, 'NSE and BSE are stock exchanges. A closing price is the end-of-session price for one share on that exchange.', margin, 548, { color: muted })
  doc.roundedRect(margin, 594, width, 94, 10).fill(surface)
  text(doc, 'Exchange', 64, 608, { bold: true, width: 100 })
  text(doc, 'Demo identifier', 202, 608, { bold: true, width: 130 })
  text(doc, 'Close per share', 383, 608, { bold: true, width: 145 })
  report.quotes.forEach((quote, index) => {
    const y = 632 + index * 24
    text(doc, quote.exchange, 64, y, { width: 100 })
    text(doc, quote.identifier, 202, y, { width: 130 })
    text(doc, 'INR ' + money.format(quote.close), 383, y, { width: 145 })
  })
  text(doc, 'Simulated session close: ' + report.quoteDate, margin, 706, { color: muted, size: 10 })
}

function comparisonPage(doc, report) {
  const [previous, current] = report.periods
  const unit = report.currency + ' ' + report.unit
  heading(doc, 'What changed this year?', 'Compare the two financial periods side by side.', 2)
  section(doc, 'Revenue', 169)
  text(doc, unit + ' | Zero baseline', margin, 196, { size: 10, color: muted })
  const min = Math.min(0, previous.revenue, current.revenue)
  const max = Math.max(0, previous.revenue, current.revenue)
  const scale = 272 / (max - min || 1)
  const zero = 151 - min * scale
  doc.moveTo(zero, 220).lineTo(zero, 324).stroke('#CDC1DD')
  report.periods.forEach((period, index) => {
    const y = 232 + index * 56
    const bar = period.revenue * scale
    text(doc, 'FY ' + period.year, margin, y + 7, { width: 88 })
    doc.rect(Math.min(zero, zero + bar), y, Math.abs(bar), 26).fill(index ? purple : '#9B83C7')
    text(doc, amounts.format(period.revenue), 435, y + 7, { width: 112, bold: true })
  })

  section(doc, 'Two-year comparison', 366)
  doc.roundedRect(margin, 391, width, 119, 10).fill(surface)
  const columns = [64, 244, 396]
  const rows = [
    ['Metric (' + unit + ')', 'FY ' + previous.year, 'FY ' + current.year],
    ['Revenue', amounts.format(previous.revenue), amounts.format(current.revenue)],
    ['Net profit', amounts.format(previous.profit), amounts.format(current.profit)]
  ]
  rows.forEach((row, index) => row.forEach((value, column) => {
    text(doc, value, columns[column], 407 + index * 33, { bold: index === 0, width: 146 })
  }))

  section(doc, 'What does this mean?', 556)
  text(doc, 'Revenue is what the company earned from sales. Net profit is what it kept after expenses and taxes. They can move at different rates when costs change.', margin, 583, { color: muted })
}

function glossaryPage(doc, report) {
  heading(doc, 'What should I look at next?', 'Use these questions when reading a company report.', 3)
  const questions = [
    ['What drove the change in profit?', 'Read the income statement and its notes to look for changes in sales and costs.'],
    ['How much debt does the company use?', 'Compare debt with shareholders’ equity and check when the debt is due.'],
    ['Why can the share price move differently from profit?', 'Share prices reflect what buyers and sellers expect about the future.']
  ]
  questions.forEach(([question, description], index) => {
    const y = 168 + index * 90
    doc.roundedRect(margin, y, width, 76, 10).fill(surface)
    text(doc, question, 62, y + 12, { bold: true, color: purple, width: 471 })
    text(doc, description, 62, y + 35, { color: muted, width: 471 })
  })
  section(doc, 'Glossary', 463)
  text(doc, 'Share — a small ownership stake in a company.\nNet profit margin — net profit as a percentage of revenue.\nEquity — what belongs to shareholders after liabilities are deducted from assets.', margin, 490, { color: muted })
  section(doc, 'Data and checks', 606)
  text(doc, report.source, margin, 632, { color: muted })
  text(doc, 'The calculation and report-content checks passed before rendering. All company figures and exchange quotes are fictional.', margin, 663, { color: muted })
}

module.exports = function pdfGenerator(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 34, info: { Title: 'MakeSENSE Beginner Equity Report' } })
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.once('error', reject)
    doc.once('end', () => resolve(Buffer.concat(chunks)))

    overviewPage(doc, report)
    doc.addPage()
    comparisonPage(doc, report)
    doc.addPage()
    glossaryPage(doc, report)
    doc.end()
  })
}
