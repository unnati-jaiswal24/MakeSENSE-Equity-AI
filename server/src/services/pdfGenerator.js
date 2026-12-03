const PDFDocument = require('pdfkit')

const margin = 38
const dark = {
  background: '#080F1A', heading: '#F4F7FC', text: '#E2E8F0',
  muted: '#B0BFD0', rule: '#2D4057', panel: '#111F31',
  blue: '#76A9F4', green: '#7DD6A4', amber: '#F2BA81',
  riskPanel: '#201C1B', signsPanel: '#11231F',
}
const light = {
  background: '#FFFFFF', heading: '#122940', text: '#252D35',
  muted: '#4F5D68', rule: '#D9E0E5', panel: '#F1F5F8',
  blue: '#345C82', green: '#276244', amber: '#79501F',
  riskPanel: '#FCF3E8', signsPanel: '#EDF6EF',
}
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const signed = value => Number.isFinite(value) ? `${value > 0 ? '+' : ''}${number.format(value)}%` : 'Unavailable'
const amount = value => Number.isFinite(value) ? `INR ${number.format(value)} cr` : 'Unavailable'
const fy = year => `FY ${year}`
const growth = (prior, latest) =>
  Number.isFinite(prior) && Number.isFinite(latest) && prior !== 0 ? (latest - prior) / prior * 100 : null

function text(doc, palette, value, x, y, width, { size = 10.5, fill = palette.text, bold = false, align = 'left' } = {}) {
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(fill)
  doc.text(value, x, y, { width, align, lineGap: 1.5 })
}

function rule(doc, palette, y) {
  doc.moveTo(margin, y).lineTo(doc.page.width - margin, y).lineWidth(0.55).stroke(palette.rule)
}

function heading(doc, palette, label, y, width) {
  rule(doc, palette, y)
  text(doc, palette, label, margin, y + 8, width, { size: 11, bold: true, fill: palette.heading })
}

function shortenOverview(doc, value, width) {
  doc.font('Helvetica').fontSize(10.5)
  const summary = value.trim().split(/(?<=[.!?])\s+/).slice(0, 2).join(' ')
  const words = summary.split(/\s+/)
  if (doc.heightOfString(summary, { width, lineGap: 1.5 }) <= 30) return summary
  while (words.length && doc.heightOfString(words.join(' ') + '…', { width, lineGap: 1.5 }) > 30) words.pop()
  return words.join(' ') + '…'
}

function metric(doc, palette, x, width, label, value, detail, fill, percentage = false) {
  doc.roundedRect(x, 194, width, 66, 7).fill(palette.panel)
  text(doc, palette, label, x + 11, 204, width - 20, { size: 9, fill: palette.muted })
  const formatted = percentage && Number.isFinite(value) ? number.format(value) + '%' : amount(value)
  doc.font('Helvetica-Bold').fontSize(17)
  const valueSize = Math.min(17, 17 * (width - 24) / doc.widthOfString(formatted))
  text(doc, palette, formatted, x + 11, 222, width - 20, { size: valueSize, fill: palette.heading, bold: true })
  text(doc, palette, detail, x + 11, 244, width - 20, { size: 9, fill })
}

function chart(doc, palette, periods, key, title, x, width, fill) {
  text(doc, palette, title, x, 334, width, { size: 9.5, fill: palette.heading, bold: true })
  const values = periods.map(period => period[key]).filter(Number.isFinite)
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const target = ((high - low) || 1) / 3
  const magnitude = 10 ** Math.floor(Math.log10(target))
  const step = ([1, 2, 2.5, 5, 10].find(value => value * magnitude >= target) || 10) * magnitude
  const floor = Math.floor(low / step)
  const ceil = Math.max(Math.ceil(high / step), floor + 1)
  const left = x + 49
  const plotWidth = width - 52
  const top = 365
  const bottom = 473
  const yOf = value => bottom - (value / step - floor) / (ceil - floor) * (bottom - top)
  const zero = yOf(0)

  for (let tick = floor; tick <= ceil; tick++) {
    const y = yOf(tick * step)
    doc.moveTo(left, y).lineTo(left + plotWidth, y).lineWidth(tick === 0 ? 0.7 : 0.4).stroke(palette.rule)
    text(doc, palette, number.format(tick * step), x, y - 4, 45, { size: 7.5, fill: palette.muted, align: 'right' })
  }

  const group = plotWidth / periods.length
  const bar = Math.min(33, group * 0.56)
  periods.forEach((period, index) => {
    const value = period[key]
    const center = left + (index + 0.5) * group
    const available = Number.isFinite(value)
    const y = available ? yOf(value) : zero
    if (available && value !== 0) {
      doc.rect(center - bar / 2, Math.min(y, zero), bar, Math.abs(y - zero)).fill(fill)
    }
    const label = available ? number.format(value) : 'N/A'
    const labelY = value < 0 && available && y + 12 <= bottom ? y + 2 : Math.min(y, zero) - 11
    text(doc, palette, label, center - group / 2, labelY, group, { size: 8, bold: true, align: 'center' })
    text(doc, palette, fy(period.year), center - group / 2, bottom + 6, group, { size: 8, fill: palette.muted, align: 'center' })
  })
}

function list(doc, palette, items, x, y, width) {
  items.forEach((item, index) => text(doc, palette, `•  ${item}`, x, y + index * 15, width))
}

function outlookFor(metrics) {
  if (![metrics.revenueGrowth, metrics.profitGrowth, metrics.debtChange].every(Number.isFinite)) {
    return ['Insufficient Data', 'One or more trend indicators are unavailable.']
  }
  if (metrics.revenueGrowth > 0 && metrics.profitGrowth > 0 && metrics.debtChange <= 0) {
    return ['Cautiously Positive', 'The indicators improved together. Check cash flow to see whether that improvement is sustainable.']
  }
  if (metrics.revenueGrowth < 0 || metrics.profitGrowth < 0 || metrics.debtChange > 0) {
    return ['Caution', 'The indicators are mixed. Check whether the company can fund its operations and meet its obligations.']
  }
  return ['Insufficient Data', 'The available indicators do not establish a clear trend.']
}

function lendingOutlook(metrics, assetQuality) {
  if (!Number.isFinite(metrics.revenueGrowth) || !Number.isFinite(metrics.profitGrowth)) {
    return ['Insufficient Data', 'Comparable income and profit trends are unavailable.']
  }
  if (metrics.revenueGrowth < 0 || metrics.profitGrowth < 0) {
    return ['Caution', 'Income or profit fell. Consider the filing’s reported drivers.']
  }
  if (!Number.isFinite(assetQuality)) {
    return ['Insufficient Data', 'The earnings trend is available. Consolidated asset quality remains unverified.']
  }
  return ['Cautiously Positive', 'Income and profit did not decline. Review asset quality alongside earnings.']
}

function render(doc, palette, report) {
  const width = doc.page.width - margin * 2
  const { periods, metrics } = report
  const [first, latest] = [periods[0], periods.at(-1)]
  const source = report.source || 'Unavailable'
  const synthetic = report.synthetic ?? /^Synthetic fixture:/i.test(source)
  const filingBacked = report.synthetic === false
  const incomeLabel = report.incomeLabel || 'Revenue'
  const profitLabel = report.profitLabel || 'Net profit'
  const isBank = report.sector === 'bank'
  const isLender = report.sector === 'nbfc'
  const previous = periods.at(-2)
  const comparable = !filingBacked || Boolean(previous && !latest.comparisonBreak && latest.year === previous.year + 1)
  const borrowingsDelta = comparable && Number.isFinite(previous?.borrowings) && Number.isFinite(latest.borrowings)
    ? latest.borrowings - previous.borrowings : null
  const debt = filingBacked ? borrowingsDelta : metrics.debtChange
  const debtLabel = !Number.isFinite(debt) ? 'Change unavailable' : debt < 0 ? 'Decreased' : debt > 0 ? 'Increased' : 'Unchanged'
  const cardWidth = (width - 18) / 3

  doc.rect(0, 0, doc.page.width, doc.page.height).fill(palette.background)
  doc.rect(margin, 33, width, 2).fill(palette.blue)
  if (synthetic) text(doc, palette, 'SAMPLE DATA', margin, 46, width, { size: 9, bold: true, fill: palette.amber, align: 'right' })
  text(doc, palette, report.company, margin, 44, synthetic ? width - 80 : width, { size: report.company.length > 43 ? 19 : 24, fill: palette.heading, bold: true })
  text(doc, palette, 'MakeSENSE Equity AI / Beginner equity research', margin, 78, width, { fill: palette.blue })

  if (filingBacked) {
    text(doc, palette, `Consolidated / ${fy(latest.year)} • ${report.industry}`, margin, 96, width,
      { size: 9, fill: palette.muted })
  }

  heading(doc, palette, 'Company overview', 114, width)
  text(doc, palette, shortenOverview(doc, report.overview || 'Business overview unavailable.', width), margin, 139, width)

  heading(doc, palette, 'Financial health', 171, width)
  metric(doc, palette, margin, cardWidth, incomeLabel, latest.revenue, `${signed(metrics.revenueGrowth)} YoY`, metrics.revenueGrowth > 0 ? palette.green : palette.text)
  metric(doc, palette, margin + cardWidth + 9, cardWidth, profitLabel, latest.profit, `${signed(metrics.profitGrowth)} YoY`, metrics.profitGrowth > 0 ? palette.green : palette.text)
  const thirdLabel = isBank ? 'Customer deposits' : isLender ? 'Gross NPA ratio' : filingBacked ? 'Borrowings' : 'Total debt'
  const thirdAmount = isBank ? latest.deposits : isLender ? latest.assetQuality : filingBacked ? latest.borrowings : latest.debt
  const thirdDetail = isBank || isLender
    ? (Number.isFinite(thirdAmount) ? fy(latest.year) : 'Consolidated figure unavailable')
    : debtLabel
  metric(doc, palette, margin + 2 * (cardWidth + 9), cardWidth, thirdLabel, thirdAmount, thirdDetail,
    debt < 0 ? palette.green : debt > 0 ? palette.amber : palette.text, isLender)

  heading(doc, palette, 'Growth trends', 300, width)
  text(doc, palette, 'INR crore / separate scales', margin, 310, width, { size: 8.5, fill: palette.muted, align: 'right' })
  doc.roundedRect(margin, 328, width, 169, 7).fill(palette.panel)
  const inset = 10
  const chartWidth = (width - inset * 3) / 2
  chart(doc, palette, periods, 'revenue', incomeLabel, margin + inset, chartWidth, palette.blue)
  chart(doc, palette, periods, 'profit', profitLabel, margin + 2 * inset + chartWidth, chartWidth, palette.green)
  const revenueTrend = growth(first.revenue, latest.revenue)
  const profitTrend = growth(first.profit, latest.profit)
  const findings = []
  if (filingBacked) {
    if (Number.isFinite(metrics.revenueTwoYear) && Number.isFinite(metrics.profitTwoYear)) {
      findings.push(`${fy(first.year)} to ${fy(latest.year)}: ${signed(metrics.revenueTwoYear)} income, ${signed(metrics.profitTwoYear)} profit.`)
    } else if (latest.year - first.year === 2) {
      findings.push('Two-year comparison unavailable due to coverage or comparability.')
    }
    if (periods.some(period => period.comparabilityNote)) findings.push('See filing notes for changes affecting comparisons.')
  } else {
    if (revenueTrend > 0 && profitTrend > revenueTrend) findings.push('Profit grew faster than revenue over the period.')
    findings.push(`Latest net profit margin: ${Number.isFinite(metrics.profitMargin) ? number.format(metrics.profitMargin) + '%' : 'Unavailable'}.`)
  }
  list(doc, palette, findings, margin, 506, width)

  heading(doc, palette, 'Positive signs and risks', 542, width)
  const priorMargin = Number.isFinite(previous?.profit) && Number.isFinite(previous?.revenue) && previous.revenue !== 0
    ? previous.profit / previous.revenue * 100
    : null
  const marginChange = comparable && !isBank && !isLender && Number.isFinite(priorMargin) && Number.isFinite(metrics.profitMargin)
    ? metrics.profitMargin - priorMargin
    : null
  const signs = [
    metrics.revenueGrowth > 0 && `${incomeLabel} increased.`,
    marginChange > 0 && 'Profitability: Profit margin improved.',
    debt < 0 && 'Debt: Total debt decreased.',
    !(marginChange > 0) && metrics.profitGrowth > 0 && 'Earnings: Net profit increased.',
  ].filter(Boolean).slice(0, 3)
  const risks = [
    debt > 0 && 'Debt: Higher balance. Affordability unclear.',
    metrics.revenueGrowth < 0 && `${incomeLabel} declined.`,
    marginChange < 0 && 'Profitability: Profit margin fell.',
    metrics.profitGrowth < 0 && 'Earnings: Net profit declined.',
    filingBacked && (isBank || isLender) && !Number.isFinite(latest.assetQuality) && 'Asset quality: Consolidated data unavailable.',
    !filingBacked && 'Cash flow: No figures available.',
    'Valuation: No price-to-earnings data.',
  ].filter(Boolean).slice(0, 3)
  const column = (width - 10) / 2
  const riskX = margin + column + 10
  doc.roundedRect(margin, 568, column, 77, 7).fill(palette.signsPanel)
  doc.roundedRect(riskX, 568, column, 77, 7).fill(palette.riskPanel)
  text(doc, palette, 'Positive signs', margin + 10, 576, column - 20, { bold: true, fill: palette.green })
  list(doc, palette, signs.length ? signs : ['No improvement confirmed.'], margin + 10, 594, column - 20)
  text(doc, palette, 'Risks to investigate', riskX + 10, 576, column - 20, { bold: true, fill: palette.amber })
  list(doc, palette, risks, riskX + 10, 594, column - 20)

  heading(doc, palette, 'AI Investment Outlook', 655, width)
  const [classification, explanation] = isBank || isLender
    ? lendingOutlook(metrics, latest.assetQuality)
    : outlookFor({ ...metrics, debtChange: debt })
  doc.roundedRect(margin, 679, width, 48, 7).fill(palette.panel)
  text(doc, palette, classification, margin + 10, 686, width - 20, { size: 13, bold: true, fill: classification === 'Caution' ? palette.amber : classification === 'Cautiously Positive' ? palette.green : palette.heading })
  text(doc, palette, 'Rules-based assessment', margin + 10, 689, width - 20, { size: 8.5, align: 'right', fill: palette.muted })
  text(doc, palette, explanation, margin + 10, 705, width - 20, { size: 9.5 })

  heading(doc, palette, 'What the numbers tell us', 730, width)
  const trends = [
    [incomeLabel.toLowerCase(), metrics.revenueGrowth],
    [profitLabel.toLowerCase(), metrics.profitGrowth],
    ...(!filingBacked ? [['debt', debt]] : []),
  ].map(([label, value]) => Number.isFinite(value)
    ? label + (value > 0 ? ' rose' : value < 0 ? ' fell' : ' held steady')
    : label + ' trend is unavailable')
  const takeaway = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(trends)
  const approvedTakeaway = report.aiNarrative?.takeaway?.trim()
  const summary = approvedTakeaway
    ? `AI-written takeaway: ${approvedTakeaway}`
    : `Compared with the previous year, ${takeaway}. Valuation remains unknown.`

  text(doc, palette, summary, margin, 752, width)
  if (approvedTakeaway && report.aiNarrative?.citations?.length) {
    const citationStart = margin + 52
    const citationRight = margin + width
    let citationX = citationStart
    let citationRow = 0
    doc.font('Helvetica-Bold').fontSize(7).fillColor(palette.muted).text('AI evidence:', margin, 793, { lineBreak: false })
    doc.font('Helvetica').fontSize(7).fillColor(palette.blue)
    report.aiNarrative.citations.forEach((citation, index) => {
      const period = Number.isInteger(citation.financialYear) ? fy(citation.financialYear) : 'Business overview'
      const label = `${period} ${String(citation.metric || 'source').replaceAll('_', ' ')}`
      const labelWidth = doc.widthOfString(label)
      const gap = index < report.aiNarrative.citations.length - 1 ? 10 : 0
      if (citationX + labelWidth > citationRight) {
        if (citationRow >= 2) throw new Error('AI evidence citations exceed available PDF space')
        citationRow += 1
        citationX = citationStart
      }
      const citationY = 793 + citationRow * 9
      doc.text(label, citationX, citationY, { lineBreak: false })
      if (citation.sourceUrl) doc.link(citationX, citationY - 1, labelWidth, 10, citation.sourceUrl)
      citationX += labelWidth + gap
    })
  }
  if (filingBacked) {
    const filing = latest.facts.revenue
    const citation = `Filing: ${fy(latest.year)} audited consolidated results`
    text(doc, palette, citation, margin, 828, width, { size: 8.5, fill: palette.blue })
    doc.link(margin, 827, 220, 12, filing.sourceUrl)
    if (first !== latest && first.facts?.revenue?.sourceUrl && first.facts.revenue.sourceUrl !== filing.sourceUrl) {
      text(doc, palette, `Earlier filing: ${fy(first.year)}`, margin + 250, 828, width - 250,
        { size: 8.5, fill: palette.blue })
      doc.link(margin + 250, 827, 130, 12, first.facts.revenue.sourceUrl)
    }
  }
}

module.exports = function pdfGenerator(report, theme = 'dark') {
  const palette = theme === 'light' ? light : dark
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: 'MakeSENSE Beginner Equity Research' } })
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.once('error', reject)
    doc.once('end', () => resolve(Buffer.concat(chunks)))
    render(doc, palette, report)
    doc.end()
  })
}
