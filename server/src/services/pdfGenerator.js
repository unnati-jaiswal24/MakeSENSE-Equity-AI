const PDFDocument = require('pdfkit')

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const M = 34
const W = PAGE_WIDTH - M * 2
const C = {
  navy: '#10223D', blue: '#365F9D', ink: '#17253A', muted: '#526176',
  pale: '#F2F6FA', line: '#D8E1EC', positive: '#26745A', warning: '#9B6221', white: '#FFFFFF',
}
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const currency = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function isDemo(report) {
  return /synthetic fixture/i.test(report.source || '')
}

function fmt(value, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable'
  return `${Number(value).toFixed(digits)}%`
}

function amount(value, unit = 'Cr') {
  return `INR ${number.format(value)} ${unit}`
}

function write(doc, value, x, y, options = {}) {
  const { size = 8, color = C.ink, bold = false, width = W, height, align = 'left' } = options
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color)
  const measured = doc.heightOfString(String(value), { width, lineGap: 1.4, align })
  if (height && measured > height + 0.2) throw new Error(`PDF text does not fit: ${String(value).slice(0, 60)}`)
  doc.text(String(value), x, y, { width, height, lineGap: 1.4, align })
  return measured
}

function label(doc, title, y, detail = '') {
  write(doc, title.toUpperCase(), M, y, { size: 8, color: C.blue, bold: true, width: 350 })
  if (detail) write(doc, detail, PAGE_WIDTH - M - 190, y, { size: 7, color: C.muted, width: 190, align: 'right' })
}

function pill(doc, value, x, y, width) {
  doc.roundedRect(x, y, width, 19, 9).fill('#EAF0F7')
  write(doc, value, x + 7, y + 5, { size: 7, color: C.navy, bold: true, width: width - 14, align: 'center' })
}

function metricCard(doc, x, y, w, title, main, sub) {
  doc.roundedRect(x, y, w, 58, 7).fill(C.pale).stroke(C.line)
  write(doc, title.toUpperCase(), x + 10, y + 8, { size: 6.6, color: C.muted, bold: true, width: w - 20 })
  write(doc, main, x + 10, y + 21, { size: 12, color: C.navy, bold: true, width: w - 20 })
  write(doc, sub, x + 10, y + 41, { size: 6.5, color: C.muted, width: w - 20 })
}

function drawChart(doc, periods, y) {
  const chartX = M + 5
  const chartY = y + 14
  const chartW = W - 10
  const chartH = 67
  const values = periods.flatMap(p => [p.revenue, p.profit])
  const max = Math.max(...values, 1) * 1.16
  const baseY = chartY + chartH
  const topY = chartY + 3
  const plotH = baseY - topY
  // Light guides and labels keep the compact chart readable without a second axis.
  for (let i = 0; i <= 2; i += 1) {
    const gy = topY + (plotH * i / 2)
    doc.moveTo(chartX + 36, gy).lineTo(chartX + chartW - 3, gy).lineWidth(0.5).stroke(C.line)
    write(doc, number.format(max * (1 - i / 2)), chartX, gy - 3, { size: 5.5, color: C.muted, width: 32, align: 'right' })
  }
  const groupW = (chartW - 42) / periods.length
  periods.forEach((p, i) => {
    const center = chartX + 42 + groupW * (i + 0.5)
    const barW = 25
    const revenueH = Math.max(1, p.revenue / max * plotH)
    const profitH = Math.max(1, p.profit / max * plotH)
    doc.roundedRect(center - barW - 3, baseY - revenueH, barW, revenueH, 2).fill(C.blue)
    doc.roundedRect(center + 3, baseY - profitH, barW, profitH, 2).fill('#82A7CE')
    write(doc, `FY ${p.year}`, center - groupW / 2, baseY + 3, { size: 6.3, color: C.muted, width: groupW, align: 'center' })
  })
  doc.roundedRect(M + 5, y + 4, 7, 7, 2).fill(C.blue)
  write(doc, 'Revenue', M + 16, y + 3, { size: 6.5, color: C.muted, width: 53 })
  doc.roundedRect(M + 73, y + 4, 7, 7, 2).fill('#82A7CE')
  write(doc, 'Net profit', M + 84, y + 3, { size: 6.5, color: C.muted, width: 64 })
  write(doc, 'INR crore', PAGE_WIDTH - M - 80, y + 3, { size: 6.5, color: C.muted, width: 80, align: 'right' })
}

function textBox(doc, x, y, w, h, title, lines, tone = C.positive) {
  doc.roundedRect(x, y, w, h, 7).fill(C.pale).stroke(C.line)
  write(doc, title, x + 10, y + 8, { size: 7.2, bold: true, color: tone, width: w - 20 })
  const content = lines.map(line => `• ${line}`).join('\n')
  write(doc, content, x + 10, y + 23, { size: 6.7, color: C.ink, width: w - 20, height: h - 28 })
}

function onePageReport(doc, report) {
  const [previous, current] = report.periods
  const metrics = report.metrics || {}
  const demo = isDemo(report)
  const changeDebt = metrics.debtChange
  const changeDebtPct = metrics.debtChangePercent
  const revenueChange = metrics.revenueGrowth
  const profitChange = metrics.profitGrowth
  const positive = []
  const risks = []
  if (Number.isFinite(revenueChange)) positive.push(`Revenue ${revenueChange >= 0 ? 'grew' : 'fell'} ${Math.abs(revenueChange).toFixed(1)}% year over year.`)
  if (Number.isFinite(profitChange)) positive.push(`Net profit ${profitChange >= 0 ? 'grew' : 'fell'} ${Math.abs(profitChange).toFixed(1)}% year over year.`)
  if (Number.isFinite(metrics.profitMargin)) positive.push(`Latest net profit margin: ${metrics.profitMargin.toFixed(1)}%.`)
  if (Number.isFinite(changeDebt)) risks.push(`Debt ${changeDebt > 0 ? 'rose' : changeDebt < 0 ? 'fell' : 'was unchanged'} by ${amount(Math.abs(changeDebt))}${Number.isFinite(changeDebtPct) ? ` (${Math.abs(changeDebtPct).toFixed(1)}%)` : ''}.`)
  risks.push('Valuation, cash flow and industry benchmarks are not supplied.')
  if (demo) risks.push('Illustrative fixture only; it is not actual company data.')
  const signs = positive.length ? positive.slice(0, 3) : ['No positive trend can be established from these periods.']

  // Header
  doc.rect(0, 0, PAGE_WIDTH, 96).fill(C.navy)
  write(doc, 'MAKESENSE EQUITY AI · BEGINNER RESEARCH', M, 19, { size: 8.2, color: '#C9D9EC', bold: true, width: 355 })
  if (demo) pill(doc, 'DEMO DATA', PAGE_WIDTH - M - 100, 16, 100)
  write(doc, report.company, M, 39, { size: 21, color: C.white, bold: true, width: 365 })
  write(doc, `${report.symbol}  ·  ${report.industry || 'Industry not provided'}  ·  FY ${previous.year}–${current.year}`, M, 68,
    { size: 8, color: '#D5E0ED', width: W })
  write(doc, 'A simple guide to understanding this company before considering an investment.', M, 105, { size: 8, color: C.muted, width: W })

  // 01: what the business does and report identity
  label(doc, '01  What does this company do?', 124)
  const overview = `${report.overview} The source does not identify its customers or provide further industry details.`
  write(doc, overview, M, 138, { size: 7.5, color: C.ink, width: W, height: 26 })
  pill(doc, `NSE ${report.quotes.find(q => q.exchange === 'NSE')?.identifier || 'Unavailable'}`, M, 169, 150)
  pill(doc, `BSE ${report.quotes.find(q => q.exchange === 'BSE')?.identifier || 'Unavailable'}`, M + 158, 169, 150)
  const nse = report.quotes.find(q => q.exchange === 'NSE')
  write(doc, `Latest available close: ${nse ? `INR ${currency.format(nse.close)}` : 'Unavailable'} per share · ${report.quoteDate || 'Date unavailable'}`,
    PAGE_WIDTH - M - 205, 174, { size: 6.5, color: C.muted, width: 205, align: 'right' })

  // 02: current values and their period changes
  label(doc, '02  How financially healthy is it?', 199, `Latest period · INR ${report.unit}`)
  const gap = 9
  const cardW = (W - gap * 2) / 3
  metricCard(doc, M, 213, cardW, 'Revenue · FY ' + current.year, amount(current.revenue), `Year-on-year change: ${fmt(revenueChange)}`)
  metricCard(doc, M + cardW + gap, 213, cardW, 'Net profit · FY ' + current.year, amount(current.profit), `Year-on-year change: ${fmt(profitChange)}`)
  const debtSub = Number.isFinite(changeDebt)
    ? `Change: ${changeDebt >= 0 ? '+' : '−'}${amount(Math.abs(changeDebt))}${Number.isFinite(changeDebtPct) ? ` (${changeDebtPct >= 0 ? '+' : '−'}${Math.abs(changeDebtPct).toFixed(1)}%)` : ''}`
    : 'Change: unavailable'
  metricCard(doc, M + 2 * (cardW + gap), 213, cardW, 'Total debt · FY ' + current.year, amount(current.debt), debtSub)
  write(doc, 'What does this tell us?', M, 278, { size: 7.1, color: C.blue, bold: true, width: 150 })
  const summary = `Sales changed ${fmt(revenueChange)} and profit changed ${fmt(profitChange)}. The latest profit margin is ${fmt(metrics.profitMargin)}; this is profit kept from each 100 of revenue, before comparison with peers.`
  write(doc, summary, M + 130, 278, { size: 6.8, color: C.muted, width: W - 130, height: 20 })

  // 03: chart and calculated findings
  label(doc, '03  Is the company growing?', 306, 'Available financial years · INR crore')
  drawChart(doc, [previous, current], 318)
  const faster = Number.isFinite(profitChange) && Number.isFinite(revenueChange)
    ? `Profit grew ${Math.abs(profitChange - revenueChange).toFixed(1)} percentage points ${profitChange >= revenueChange ? 'faster' : 'slower'} than revenue.`
    : 'Profit growth relative to revenue is unavailable.'
  write(doc, `Calculated findings: Revenue ${fmt(revenueChange)}; net profit ${fmt(profitChange)}; ${faster}`,
    M, 407, { size: 6.7, color: C.muted, width: W, height: 13 })

  // 04: balanced evidence and checks
  label(doc, '04  What are the positive signs and risks?', 431)
  const boxGap = 10
  const boxW = (W - boxGap) / 2
  textBox(doc, M, 444, boxW, 66, 'Positive signs · based on the figures', signs, C.positive)
  textBox(doc, M + boxW + boxGap, 444, boxW, 66, 'Risks / missing information', risks, C.warning)

  // 05: a cautious non-advisory outcome; no LLM is connected in this project.
  label(doc, '05  AI Investment Outlook', 525)
  doc.roundedRect(M, 538, W, 61, 8).fill('#EAF0F7').stroke(C.line)
  write(doc, 'INSUFFICIENT DATA', M + 12, 549, { size: 10, color: C.navy, bold: true, width: 145 })
  write(doc, 'This report uses synthetic sample figures and has no connected LLM, live market feed, valuation, cash-flow or industry comparison. No investment conclusion can be supported.',
    M + 165, 548, { size: 7, color: C.ink, width: W - 177, height: 39 })
  write(doc, 'Assessment: Available figures are too limited and synthetic to support an investment conclusion.', M + 12, 582,
    { size: 6.2, color: C.muted, width: W - 24 })

  // 06: beginner questions to guide further research
  label(doc, '06  What should a beginner check next?', 614)
  const questions = [
    'Is the current share price reasonable compared with its earnings?',
    'Can the company maintain its profit growth?',
    'Does it have a strong position against competitors?',
    'Are there any major risks in its industry?',
  ]
  const qGap = 10
  const qW = (W - qGap) / 2
  questions.forEach((question, i) => {
    const row = Math.floor(i / 2)
    const col = i % 2
    const x = M + col * (qW + qGap)
    const y = 629 + row * 28
    doc.roundedRect(x, y, qW, 22, 5).fill(C.pale).stroke(C.line)
    write(doc, `${i + 1}. ${question}`, x + 8, y + 7, { size: 6.8, color: C.ink, width: qW - 16 })
  })

  // Footer: source and method, with the required sample-data disclaimer verbatim.
  doc.moveTo(M, 694).lineTo(PAGE_WIDTH - M, 694).lineWidth(0.7).stroke(C.line)
  write(doc, `Method: Python calculated growth and profit margin from FY ${previous.year}–${current.year}. Source: ${report.source}. ${demo ? 'Figures are synthetic.' : 'Figures are from the stated source.'} AI interpretation: not performed; this project has no connected LLM.`,
    M, 702, { size: 6.2, color: C.muted, width: W, height: 17 })
  write(doc, 'Financial figures and findings are illustrative and do not represent actual company information.',
    M, 723, { size: 6.4, color: C.navy, bold: true, width: W })
  write(doc, 'Limitations: no verified customers, valuation, cash-flow detail, industry benchmarks or live data. Educational research only; not a buy or sell recommendation.',
    M, 735, { size: 6, color: C.muted, width: W })
}

module.exports = function pdfGenerator(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: 'MakeSENSE Beginner Equity Research' } })
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.once('error', reject)
    doc.once('end', () => resolve(Buffer.concat(chunks)))
    try {
      onePageReport(doc, report)
      doc.end()
    } catch (error) {
      doc.end()
      reject(error)
    }
  })
}
