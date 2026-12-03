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
    .text('DEMO values are synthetic; filing-backed PDFs use the curated local filing catalog.', x, 787, { width: contentWidth })
}

header('Problem and implemented system')
section('Problem and users', 'Indian equity research asks learners and early-stage researchers to collect company facts, compare financial periods, calculate ratios, and inspect the source behind each number. MakeSENSE demonstrates a checked report workflow. It does not provide investment advice or verified market research.')
section('Architecture', 'React 19/Vite provides public company discovery, signup/login, protected research, and private history. Express 5 uses Prisma 7/PostgreSQL for users, device sessions, refresh-token hashes, report metadata and private PDF bytes. Filing-backed POST /api/research requires an active session. It launches a bounded Python LangGraph process that selects a local filing, calculates and verifies metrics, and loads evidence. Optional Gemini Writer → deterministic claim check → Reviewer runs before document/evidence validation and PDFKit rendering.')
doc.font('Helvetica-Bold').fontSize(9).fillColor(colors.navy).text('INPUT', x, y)
doc.font('Helvetica').fontSize(9).fillColor(colors.ink).text(' -> Validate -> Select filing/year -> Calculate -> Verify -> Optional Writer/Reviewer -> Check -> PDF', x + 49, y, { width: 455 })
y += 18
section('Scope and tools', 'The backend uses a curated filing catalog for ten companies plus a public synthetic DEMO fixture, which is not persisted. Tools include the catalog/provenance validator, financial metric calculator, verifier, matched-evidence loader, optional Gemini Writer/Reviewer, document validator, and PDFKit renderer. Filings are not refreshed at request time; no live market API is configured.', { gap: 5 })
card('Applicable cases', `${results.applicable_cases}/${results.test_set_size - results.not_applicable_cases}`, 'all executable evaluation cases', x)
card('Case pass rate', `${(results.metrics.workflow_case_pass_rate * 100).toFixed(0)}%`, 'deterministic local checks', x + 176)
card('Intent routing', `${(results.metrics.intent_routing_accuracy * 100).toFixed(0)}%`, 'expected-intent cases', x + 352)
footer()

doc.addPage(); page = 2; header('Guardrails and measured evaluation')
section('Input and execution controls', 'Express caps JSON at 8 KiB and validates request types. The graph checks symbol characters and input lengths. Unsupported advice and comparison requests end before retrieval. LangGraph has a 20-step recursion limit; the Express subprocess is limited to 8 seconds and 1 MiB of output. The graph is acyclic and uses no retry loop.')
section('Financial and output controls', 'Each filing fact is checked for company, fiscal year, consolidated basis, INR, source locator, and normalized value. YoY and two-year metrics are distinct; flagged comparability breaks and zero denominators remain unavailable. AI drafts must cite same-company periods and pass explicit figure, year, trend, and citation checks plus a Reviewer; one revision is allowed. AI errors fail closed. With Gemini disabled, the deterministic report remains available. The document check blocks malformed or cross-company AI citations before PDF rendering.')
table(['Metric', 'Method', 'Observed'], [
  ['Workflow case pass', 'Passing / applicable cases', `${results.metrics.applicable_cases_passed}/${results.applicable_cases} = ${(results.metrics.workflow_case_pass_rate * 100).toFixed(1)}%`],
  ['Intent routing', 'Correct expected intents / cases with an expected intent', `${(results.metrics.intent_routing_accuracy * 100).toFixed(1)}%`],
  ['Mean graph latency', 'In-process deterministic run duration', `${results.metrics.average_workflow_latency_ms} ms`],
  ['Auth/report persistence', 'Loopback PostgreSQL makesense_test', 'Passed'],
], [127, 258, 126], 34)
y += 12
section('Test set and method', 'The deterministic JSON evaluation has 22 cases: 19 applicable workflow/filing/calculation cases. Live provider and outage behavior is not run by that offline runner. Pytest mocks Writer/Reviewer timeouts, malformed responses, fabricated numbers, missing citations, mixed-company evidence, and prompt injection. API tests exercise validation and safe failures. The isolated PostgreSQL integration run applies migrations to makesense_test and checks auth, rotation/reuse, report persistence, and cross-user denial. The offline smoke test checks all 30 company-year pairs. Latest runs passed 36 Python, 23 API, and 13 frontend tests; no Gemini key or live financial API is used.', { gap: 5 })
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
section('Limitations', 'The filing catalog is curated and static, not live retrieval. Gemini is optional; no live model evaluation has been run. Local draft checks cover explicit numbers, years, trends, citations, and selected unsupported wording but do not prove every qualitative claim semantically. The classifier uses conservative keyword rules. Refresh rate limits are per process; PDF retention quotas and a UI for revoking other device sessions are not implemented.')
section('Next steps for a real research product', 'Automate filing refresh with human audit and source freshness checks. Add browser-level request-race tests and stronger semantic claim grounding before relying on model-written summaries. Run live Gemini evaluation only with an approved test credential and publish those results separately from mocked tests.')
section('Safety statement', 'MakeSENSE Equity AI is an academic research demo. It is not a recommendation to buy, sell, or hold any security, and its synthetic sample values must not be used to make financial decisions.', { color: colors.muted, gap: 0 })
footer()
doc.end()
stream.on('finish', () => console.log(`Wrote ${outputPath}`))
stream.on('error', error => { console.error(error); process.exitCode = 1 })
