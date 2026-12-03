// Inspect the structured report before passing it to the PDF renderer.
module.exports = function pdfInspector(report, evidence = []) {
  const findings = []
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    return ['Report must be a structured object']
  }
  const years = Array.isArray(report.years) ? report.years : []
  const periods = Array.isArray(report.periods) ? report.periods : []
  const sourceEvidence = Array.isArray(evidence) ? evidence : []
  const metrics = report.metrics && typeof report.metrics === 'object' ? report.metrics : {}
  const filingBacked = report.synthetic === false
  if (typeof report.company !== 'string' || !report.company.trim() || typeof report.symbol !== 'string' || !report.symbol.trim()) findings.push('Company identity is required')
  if (typeof report.source !== 'string' || !report.source.trim()) findings.push('Source reference is required')
  if (report.currency !== 'INR' || report.unit !== 'crore') findings.push('Expected source amounts in INR crore')
  if (!Array.isArray(report.years) || !(filingBacked ? [1, 2, 3] : [2, 3]).includes(years.length) || !years.every((year, index) =>
    Number.isInteger(year) && (index === 0 || year === years[index - 1] + 1)
  )) findings.push('Expected two or three consecutive financial years')

  if (typeof report.overview !== 'string' || !report.overview.trim()) findings.push('Company overview is required')
  if (!Array.isArray(report.periods) || periods.length !== years.length || !periods.every((period, index) =>
    period.year === years[index] && ['revenue', 'profit'].every(key =>
      Number.isFinite(period[key]) || (filingBacked && index < years.length - 1 &&
        period[key] === null && period.facts?.[key]?.missingReason)
    )
  )) findings.push('Expected financial periods with revenue and profit')

  if (!filingBacked && !Number.isFinite(periods.at(-1)?.debt)) findings.push('Expected latest period debt')

  if (filingBacked) {
    const latestFacts = periods.at(-1)?.facts
    if (report.reportingBasis !== 'consolidated' || !['revenue', 'profit'].every(key =>
      latestFacts?.[key]?.sourceUrl?.startsWith('https://') && latestFacts[key].locator
    )) findings.push('Expected a consolidated filing citation for income and profit')
  }
  const extraMetrics = filingBacked ? ['revenueTwoYear', 'profitTwoYear'] : ['debtChange', 'debtChangePercent']
  for (const metric of ['revenueGrowth', 'profitGrowth', 'profitMargin', 'debtToEquity', ...extraMetrics]) {
    const value = metrics[metric]
    if (value !== null && !Number.isFinite(value)) findings.push(`Invalid report metric: ${metric}`)
  }

  if (report.aiNarrative !== undefined) {
    const narrative = report.aiNarrative
    if (!narrative || typeof narrative.takeaway !== 'string' || !narrative.takeaway.trim()) {
      findings.push('Approved AI takeaway is missing')
    }
    const evidenceIds = narrative?.evidenceIds
    const citations = narrative?.citations
    if (!Array.isArray(evidenceIds) || !evidenceIds.length || !Array.isArray(citations) || !citations.length) {
      findings.push('Approved AI takeaway is missing citations')
    } else {
      const evidenceById = new Map(sourceEvidence.filter(item => item && typeof item.id === 'string').map(item => [item.id, item]))
      if (new Set(evidenceIds).size !== evidenceIds.length || evidenceIds.some(id => !evidenceById.has(id))) {
        findings.push('Approved AI takeaway cites unavailable evidence')
      }
      if (citations.length !== evidenceIds.length || citations.some((citation, index) =>
        citation?.id !== evidenceIds[index]
      )) findings.push('Approved AI citation metadata does not match its evidence IDs')
      for (const id of evidenceIds) {
        const item = evidenceById.get(id)
        if (!item) continue
        const citation = citations.find(entry => entry?.id === id)
        if ((item.company_id || item.company_symbol) !== report.symbol) {
          findings.push('Approved AI takeaway cites another company')
          break
        }
        if (item.financial_year !== undefined && !years.includes(item.financial_year)) {
          findings.push('Approved AI takeaway cites an unselected financial year')
          break
        }
        if (
          citation?.financialYear !== item.financial_year
          || citation?.sourceUrl !== item.source_url
          || citation?.locator !== item.locator
        ) {
          findings.push('Approved AI citation metadata does not match its source evidence')
          break
        }
        if (filingBacked && (
          item.reporting_basis !== report.reportingBasis
          || !String(item.source_url || '').startsWith('https://')
          || !item.locator
        )) {
          findings.push('Approved AI takeaway cites unverified filing evidence')
          break
        }
      }
    }
  }
  return findings
}
