// Inspect the structured report before passing it to the PDF renderer.
module.exports = function pdfInspector(report) {
  const findings = []
  const years = report.years || []
  if (!report.company?.trim() || !report.symbol?.trim()) findings.push('Company identity is required')
  if (!report.source?.trim()) findings.push('Source reference is required')
  if (report.currency !== 'INR' || report.unit !== 'crore') findings.push('Expected source amounts in INR crore')
  if (![2, 3].includes(years.length) || !years.every((year, index) =>
    Number.isInteger(year) && (index === 0 || year === years[index - 1] + 1)
  )) findings.push('Expected two or three consecutive financial years')

  if (!report.overview?.trim()) findings.push('Company overview is required')
  if (!report.periods || report.periods.length !== years.length || !report.periods.every((period, index) =>
    period.year === years[index] && Number.isFinite(period.revenue) && Number.isFinite(period.profit)
  )) findings.push('Expected financial periods with revenue and profit')

  if (!Number.isFinite(report.periods?.at(-1)?.debt)) findings.push('Expected latest period debt')

  for (const metric of ['revenueGrowth', 'profitGrowth', 'profitMargin', 'debtChange', 'debtChangePercent', 'debtToEquity']) {
    const value = report.metrics[metric]
    if (value !== null && !Number.isFinite(value)) findings.push(`Invalid report metric: ${metric}`)
  }
  return findings
}
