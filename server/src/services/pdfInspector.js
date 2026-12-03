// Inspect the structured report before passing it to the PDF renderer.
module.exports = function pdfInspector(report) {
  const findings = []
  const years = report.years || []
  const filingBacked = report.synthetic === false
  if (!report.company?.trim() || !report.symbol?.trim()) findings.push('Company identity is required')
  if (!report.source?.trim()) findings.push('Source reference is required')
  if (report.currency !== 'INR' || report.unit !== 'crore') findings.push('Expected source amounts in INR crore')
  if (!(filingBacked ? [1, 2, 3] : [2, 3]).includes(years.length) || !years.every((year, index) =>
    Number.isInteger(year) && (index === 0 || year === years[index - 1] + 1)
  )) findings.push('Expected two or three consecutive financial years')

  if (!report.overview?.trim()) findings.push('Company overview is required')
  if (!report.periods || report.periods.length !== years.length || !report.periods.every((period, index) =>
    period.year === years[index] && ['revenue', 'profit'].every(key =>
      Number.isFinite(period[key]) || (filingBacked && index < years.length - 1 &&
        period[key] === null && period.facts?.[key]?.missingReason)
    )
  )) findings.push('Expected financial periods with revenue and profit')

  if (!filingBacked && !Number.isFinite(report.periods?.at(-1)?.debt)) findings.push('Expected latest period debt')

  if (filingBacked) {
    const latestFacts = report.periods?.at(-1)?.facts
    if (report.reportingBasis !== 'consolidated' || !['revenue', 'profit'].every(key =>
      latestFacts?.[key]?.sourceUrl?.startsWith('https://') && latestFacts[key].locator
    )) findings.push('Expected a consolidated filing citation for income and profit')
  }
  const extraMetrics = filingBacked ? ['revenueTwoYear', 'profitTwoYear'] : ['debtChange', 'debtChangePercent']
  for (const metric of ['revenueGrowth', 'profitGrowth', 'profitMargin', 'debtToEquity', ...extraMetrics]) {
    const value = report.metrics[metric]
    if (value !== null && !Number.isFinite(value)) findings.push(`Invalid report metric: ${metric}`)
  }
  return findings
}
