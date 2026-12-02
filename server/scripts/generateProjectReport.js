const fs = require('node:fs')
const path = require('node:path')
const PDFDocument = require('pdfkit')

const root = path.resolve(__dirname, '../..')
const results = JSON.parse(fs.readFileSync(path.join(root, 'server/evaluation/evaluation_results.json'), 'utf8'))
const outputPath = path.join(root, 'documentation/project_report.pdf')
const doc = new PDFDocument({ size: 'A4', margin: 42, info: { Title: 'MakeSENSE Equity AI Technical Project Report', Author: 'MakeSENSE Equity AI Team' } })
const stream = fs.createWriteStream(outputPath)
doc.pipe(stream)

const colors = { navy: '#0B1D33', blue: '#244E74', ink: '#192B40', muted: '#5D6B7A', pale: '#F1F5F8', border: '#D7E0E8', green: '#1E6A56' }
const x = 42
const contentWidth = 511
let y = 42
let page = 1

function header(title) {
  doc.rect(0, 0, 595.28, 80).fill(colors.navy)
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9).text('MAKESENSE EQUITY AI  /  TECHNICAL PROJECT REPORT', x, 19)
  doc.font('Helvetica').fontSize(8).fillColor('#CBD8E5').text(`Evaluation run ${results.executed_at_utc.slice(0, 10)}  |  Page ${page} of 3`, 390, 19, { width: 165, align: 'right' })
  doc.font('Helvetica-Bold').fontSize(22).fillColor('#FFFFFF').text(title, x, 42)
  y = 100
}

function section(title, body, options = {}) {
  const size = options.size || 9.4
  const color = options.color || colors.ink
  doc.font('Helvetica-Bold').fontSize(13).fillColor(colors.blue).text(title, x, y)
  y += 20
  doc.font('Helvetica').fontSize(size).fillColor(color)
  const height = doc.heightOfString(body, { width: contentWidth, lineGap: 3 })
  doc.text(body, x, y, { width: contentWidth, lineGap: 3 })
  y += height + (options.gap ?? 13)
}

function card(label, value, detail, left) {
  doc.roundedRect(left, y, 158, 70, 8).fill(colors.pale).stroke(colors.border)
  doc.font('Helvetica-Bold').fontSize(8).fillColor(colors.muted).text(label.toUpperCase(), left + 11, y + 10, { width: 136 })
  doc.font('Helvetica-Bold').fontSize(19).fillColor(colors.navy).text(value, left + 11, y + 27, { width: 136 })
  doc.font('Helvetica').fontSize(7.6).fillColor(colors.muted).text(detail, left + 11, y + 51, { width: 136 })
}

function table(headers, rows, widths, rowHeight = 31) {
  const startY = y
  let left = x
  doc.rect(x, y, widths.reduce((a, b) => a + b, 0), 24).fill(colors.navy)
  headers.forEach((label, i) => {
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF').text(label, left + 7, y + 8, { width: widths[i] - 14 })
    left += widths[i]
  })
  y += 24
  rows.forEach((row, index) => {
    doc.rect(x, y, widths.reduce((a, b) => a + b, 0), rowHeight).fill(index % 2 ? '#FFFFFF' : colors.pale).stroke(colors.border)
    left = x
    row.forEach((value, i) => {
      doc.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor(colors.ink)
        .text(String(value), left + 7, y + 7, { width: widths[i] - 14, height: rowHeight - 10, ellipsis: true })
      left += widths[i]
    })
    y += rowHeight
  })
  y = Math.max(y, startY + 24)
}

function footer() {
  doc.moveTo(x, 780).lineTo(553, 780).stroke(colors.border)
  doc.font('Helvetica').fontSize(7.5).fillColor(colors.muted)
    .text('Academic demo - all company financial values shown by the report API are synthetic.', x, 787, { width: contentWidth })
}

header('Problem and implemented system')
section('Problem and users', 'Indian equity research asks learners and early-stage researchers to collect company facts, compare financial periods, calculate ratios, and inspect the source behind each number. MakeSENSE demonstrates a checked report workflow. It does not provide investment advice or verified market research.')
section('Architecture', 'React 19/Vite provides company information pages and browser-local demo previews. Express 5 exposes POST /research and launches a bounded Python process running a typed LangGraph StateGraph. Conditional edges validate input, classify supported company research, retrieve a local fixture, calculate metrics, and independently verify formulas and source identity. JavaScript document checks precede PDFKit rendering of a one-page beginner research sheet.')
doc.font('Helvetica-Bold').fontSize(9).fillColor(colors.navy).text('INPUT', x, y)
doc.font('Helvetica').fontSize(9).fillColor(colors.ink).text(' -> Validate / intent -> Read DEMO fixture -> Calculate -> Verify -> Document check -> PDF', x + 49, y, { width: 455 })
y += 18
section('Scope and tools', 'The only report dataset is server/fixtures/companyFinancialData.json and contains one synthetic DEMO company. Tools are the fixture reader, financial metric calculator, metric/source verifier, document validator, and PDFKit renderer. There is no LLM, external data API, database, comparison workflow, or checkpoint store. Local previews remain separate; the workspace has an explicit action for requesting this backend sample PDF.', { gap: 5 })
card('Applicable cases', `${results.applicable_cases}/${results.test_set_size - results.not_applicable_cases}`, 'all executable evaluation cases', x)
card('Case pass rate', `${(results.metrics.workflow_case_pass_rate * 100).toFixed(0)}%`, 'deterministic local checks', x + 176)
card('Intent routing', `${(results.metrics.intent_routing_accuracy * 100).toFixed(0)}%`, 'expected-intent cases', x + 352)
footer()

doc.addPage(); page = 2; header('Guardrails and measured evaluation')
section('Input and execution controls', 'Express caps JSON at 8 KiB and validates request types. The graph checks symbol characters and input lengths. Unsupported advice and comparison requests end before retrieval. LangGraph has a 20-step recursion limit; the Express subprocess is limited to 8 seconds and 1 MiB of output. The graph is acyclic and uses no retry loop.')
section('Financial and output controls', 'Unknown companies and malformed periods stop processing. Calculations are derived only from the synthetic fixture; zero denominators produce unavailable (null) values. A separate verifier recomputes revenue growth, profit growth, profit margin, debt change, debt change percentage and debt/equity, and checks source identity. A JavaScript document check runs before one-page PDF output. The report labels values fictional and states that no LLM interpretation was performed. No live timestamp or external-source conflict resolver exists.')
table(['Metric', 'Method', 'Observed'], [
  ['Workflow case pass', 'Passing / applicable cases', `${results.metrics.applicable_cases_passed}/${results.applicable_cases} = ${(results.metrics.workflow_case_pass_rate * 100).toFixed(1)}%`],
  ['Intent routing', 'Correct expected intents / cases with an expected intent', `${(results.metrics.intent_routing_accuracy * 100).toFixed(1)}%`],
  ['Mean graph latency', 'In-process deterministic run duration', `${results.metrics.average_workflow_latency_ms} ms`],
  ['API / LLM / tool failure recovery', 'Not measured; integrations absent', 'N/A'],
], [127, 258, 126], 34)
y += 12
section('Test set and method', 'The reproducible JSON dataset has 16 scenarios: valid research, calculation, unknown company, empty/malformed/oversized inputs, unsupported advice and comparison, missing financial data, conflicting source label, external API failure, LLM failure, external tool failure, and repeated-query consistency. Thirteen cases execute against the implementation; the three integration outage cases are N/A because those integrations are absent. Python node/graph tests and Express endpoint tests use the local fixture. Nine frontend tests cover the API service, company search, and local-preview labeling/persistence. The test runs completed 14 Python, 5 API and 9 frontend tests successfully.', { gap: 5 })
section('Interpretation', `Run recorded ${results.executed_at_utc}. Mean latency is graph-only; it excludes subprocess startup, network transport, and PDF rendering. The 100% case result is not a claim of real-world financial accuracy, answer groundedness, or LLM performance. Raw per-case output is preserved in server/evaluation/evaluation_results.json.`, { size: 8.8, color: colors.muted, gap: 0 })
footer()

doc.addPage(); page = 3; header('Team, limitations and next steps')
section('Team contributions', 'Names and role descriptions below are retained from the project README and confirmed for inclusion by the project owner. Individual responsibilities are not inferred from commit history.')
table(['Team member', 'Responsibilities recorded in project README'], [
  ['Unnati Jaiswal', 'Agent orchestration, workflow and backend'],
  ['Vani Bansal', 'Financial data acquisition, normalization and data model'],
  ['Sumayya Khan', 'Financial calculations and competitor analysis'],
  ['Prachi Chaurasiya', 'Verification, report generation and frontend'],
], [160, 351], 38)
y += 24
section('Limitations', 'Only one fictional DEMO fixture can produce a backend report. The company directory and homepage showcase are illustrative and do not use the report API. The frontend stores previews locally. The workflow has keyword intent rules and no natural-language company resolution, LLM, live prices, filing retrieval, external company data, or source timestamps. No demo video is present; a truthful recording script is provided separately.')
section('Next steps for a real research product', 'Connect a licensed, timestamped financial data source and show its provenance. Integrate the React report flow with the backend, then test source conflicts, freshness, API outages, and missing filings using controlled fixtures. Add LLM interpretation only after retrieved facts and calculations are independently validated. Re-run the evaluation and report measured results after each integration.')
section('Safety statement', 'MakeSENSE Equity AI is an academic research demo. It is not a recommendation to buy, sell, or hold any security, and its synthetic sample values must not be used to make financial decisions.', { color: colors.muted, gap: 0 })
footer()
doc.end()
stream.on('finish', () => console.log(`Wrote ${outputPath}`))
stream.on('error', error => { console.error(error); process.exitCode = 1 })
