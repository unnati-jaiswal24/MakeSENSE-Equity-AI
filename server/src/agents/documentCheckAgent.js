const pdfInspector = require('../services/pdfInspector')

module.exports = function documentCheckAgent(report, evidence = []) {
  const findings = pdfInspector(report, evidence)
  return { status: findings.length ? 'blocked' : 'pass', findings }
}
