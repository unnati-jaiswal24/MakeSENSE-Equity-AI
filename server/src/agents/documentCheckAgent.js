const pdfInspector = require('../services/pdfInspector')

module.exports = function documentCheckAgent(report) {
  const findings = pdfInspector(report)
  return { status: findings.length ? 'blocked' : 'pass', findings }
}
