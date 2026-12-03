import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  Download,
  FileText,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { ButtonLink, DemoNotice, EmptyState, ErrorState } from './components'
import { IncomeChart, ProfitChart } from './charts'
import { companies, demoSeries, researchService } from './researchService'
import { fetchReportPdf, getReport, updateReportSaved } from './authApi.js'
import { LoadingSkeleton } from './components'

const change = (previous, current) => ((current - previous) / previous) * 100
const formatChange = (value) => (value > 0 ? '+' : '') + value.toFixed(1) + '%'
const amount = (value) => '₹' + value + ' cr'

export function FinancialMetricCard({ label, value, delta }) {
  return (
    <div className="card metric">
      <span>{label}</span>
      <strong
        className={
          delta === undefined ? '' : delta < 0 ? 'negative' : 'positive'
        }
      >
        {value}
      </strong>
    </div>
  )
}
export function FinancialComparisonTable({ previous, current }) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="Financial comparison"
    >
      <table>
        <caption>Illustrative figures in INR crore</caption>
        <thead>
          <tr>
            <th scope="col">Metric</th>
            <th scope="col">{previous.year}</th>
            <th scope="col">{current.year}</th>
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['Total income', 'income'],
            ['Net profit', 'profit'],
          ].map(([label, key]) => {
            const delta = change(previous[key], current[key])
            return (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{previous[key]}</td>
                <td>{current[key]}</td>
                <td className={delta < 0 ? 'negative' : 'positive'}>
                  {formatChange(delta)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
export function AIInsightCard({
  title,
  children,
  icon: Icon = FileText,
  initiallyOpen = false,
}) {
  return (
    <details className="card insight" open={initiallyOpen || undefined}>
      <summary>
        <Icon size={18} />
        {title}
        <ChevronDown size={17} />
      </summary>
      <div>{children}</div>
    </details>
  )
}
export function RiskCard({ children }) {
  return (
    <AIInsightCard title="Potential Risks" icon={TriangleAlert}>
      {children}
    </AIInsightCard>
  )
}
export function VerificationStatus({ verification }) {
  const checks = [
    ['calculations', 'Financial calculations'],
    ['sources', 'Source references'],
    ['document', 'Document check'],
  ]
  const labels = { passed: 'Passed', failed: 'Failed', pending: 'Pending' }
  return (
    <section className="card report-section">
      <h2>
        <ShieldCheck size={22} /> Verification status
      </h2>
      <p>
        {verification?.status === 'approved'
          ? 'Approved by the backend.'
          : 'Approval unavailable. Sample reports have no backend verification.'}
      </p>
      <ul className="verification-list">
        {checks.map(([key, label]) => (
          <li key={key}>
            <span>{label}</span>
            <span className="pill">
              {labels[verification?.checks?.[key]] || 'Unavailable'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
export function SourceReference({ source }) {
  return (
    <li>
      <a href={source.url} target="_blank" rel="noreferrer">
        {source.name}
      </a>
      <p>
        {source.year} · Page {source.page}
      </p>
    </li>
  )
}
export function ReportHeader({ report, saved, onSave, onDownload }) {
  const canDownload =
    !!report.pdfUrl && report.verification?.status === 'approved'
  return (
    <>
      <Link className="text-link" to="/dashboard/recent">
        <ArrowLeft size={16} /> Recent Analyses
      </Link>
      <div className="report-header">
        <div>
          <span className="pill">Sample preview</span>
          <h1>{report.company.name}</h1>
          <p>
            {report.company.ticker} · {report.company.industry} · {report.year}{' '}
            · {report.basis}
          </p>
        </div>
        <div className="actions">
          <button
            className="button secondary"
            aria-pressed={saved}
            onClick={onSave}
          >
            <Bookmark size={17} />
            {saved ? 'Saved' : 'Save report'}
          </button>
          <button
            className="button"
            disabled={!canDownload}
            aria-describedby={!canDownload ? 'pdf-unavailable' : undefined}
            onClick={onDownload}
          >
            <Download size={17} /> Download PDF
          </button>
        </div>
      </div>
      {!canDownload && (
        <p className="muted" id="pdf-unavailable">
          PDF download is unavailable for sample reports.
        </p>
      )}
    </>
  )
}

function SampleReport({ id, report }) {
  const [savedIds, setSavedIds] = useState(researchService.listSaved)
  const [error, setError] = useState('')
  const index =
    { 'FY 2022–23': 1, 'FY 2023–24': 2, 'FY 2024–25': 3 }[report.year] ?? 3
  const data = demoSeries.slice(index - 1, index + 1)
  const [previous, current] = data
  const incomeGrowth = change(previous.income, current.income)
  const profitGrowth = change(previous.profit, current.profit)
  const competitors = companies.filter((company) =>
    report.competitors.includes(company.ticker),
  )
  async function download() {
    try {
      const blob = await researchService.downloadPdf(report)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'research-report.pdf'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) {
      setError(failure.message)
    }
  }
  return (
    <div className="report">
      <ReportHeader
        report={report}
        saved={savedIds.includes(id)}
        onSave={() => {
          try {
            setSavedIds(researchService.toggleSaved(id))
          } catch (failure) {
            setError(failure.message)
          }
        }}
        onDownload={download}
      />
      {error && <ErrorState>{error}</ErrorState>}
      <DemoNotice>
        <strong>Illustrative dataset.</strong> All financial figures and example
        insights below are fictional and do not represent {report.company.name}.
      </DemoNotice>
      {competitors.length > 0 && (
        <p>
          Selected for comparison:{' '}
          {competitors.map((company) => company.name).join(', ')}. Peer data is
          unavailable in this preview.
        </p>
      )}
      <div className="grid-four">
        <FinancialMetricCard
          label="Total Income"
          value={amount(current.income)}
        />
        <FinancialMetricCard
          label="Net Profit"
          value={amount(current.profit)}
        />
        <FinancialMetricCard
          label="Income Growth"
          value={formatChange(incomeGrowth)}
          delta={incomeGrowth}
        />
        <FinancialMetricCard
          label="Net Profit Growth"
          value={formatChange(profitGrowth)}
          delta={profitGrowth}
        />
      </div>
      <section className="card report-section">
        <h2>Year-over-year comparison</h2>
        <FinancialComparisonTable previous={previous} current={current} />
      </section>
      <div className="grid-two">
        <section className="card report-section">
          <h2>Total Income</h2>
          <p>Illustrative · INR crore</p>
          <IncomeChart data={data} />
        </section>
        <section className="card report-section">
          <h2>Net Profit</h2>
          <p>Illustrative · INR crore</p>
          <ProfitChart data={data} />
        </section>
      </div>
      <section className="report-insights">
        <h2>Insights preview</h2>
        <p>Sample explanations for the fictional dataset.</p>
        <AIInsightCard title="Business Overview" initiallyOpen>
          {report.company.description}
        </AIInsightCard>
        <AIInsightCard title="Financial Performance Explanation">
          In the sample dataset, income changed by {formatChange(incomeGrowth)}{' '}
          and profit by {formatChange(profitGrowth)}.
        </AIInsightCard>
        <AIInsightCard title="Key Findings">
          Compare income and net profit together to see whether the business
          kept more of each rupee it earned.
        </AIInsightCard>
        <RiskCard>
          In a real report, compare expenses, cash flow and debt before drawing
          conclusions about business risk.
        </RiskCard>
        <AIInsightCard title="Bull Case">
          A real bull case would look for filing evidence that stronger income
          and profit can continue.
        </AIInsightCard>
        <AIInsightCard title="Bear Case">
          A real bear case would look for filing evidence of rising costs or
          slowing demand.
        </AIInsightCard>
      </section>
      <VerificationStatus verification={report.verification} />
      <section className="card report-section">
        <h2>Sources</h2>
        {report.sources.length ? (
          <ul>
            {report.sources.map((source) => (
              <SourceReference key={source.url + source.page} source={source} />
            ))}
          </ul>
        ) : (
          <p>No filings were retrieved for this illustrative report.</p>
        )}
      </section>
      <p className="muted">
        This report is for research and educational purposes and is not
        investment advice.
      </p>
    </div>
  )
}

function SavedReport({ report }) {
  const [current, setCurrent] = useState(report)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [pdfUrl, setPdfUrl] = useState('')
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl) }, [pdfUrl])

  async function openPdf() {
    setLoading(true)
    setError('')
    try {
      const blob = await fetchReportPdf(current.id)
      setPdfUrl(URL.createObjectURL(blob))
    } catch (failure) {
      setError(failure.message || 'Report could not be opened.')
    } finally {
      setLoading(false)
    }
  }

  async function toggleSaved() {
    try {
      const updated = await updateReportSaved(current.id, !current.savedAt)
      setCurrent(updated)
      setError('')
    } catch (failure) {
      setError(failure.message || 'Report could not be updated.')
    }
  }

  return (
    <div className="report">
      <Link className="text-link" to="/dashboard/recent"><ArrowLeft size={16} /> Recent Analyses</Link>
      <div className="report-header">
        <div>
          <span className="pill">Private report</span>
          <h1>{current.companyName}</h1>
          <p>{current.companySymbol} · FY {current.fiscalYear} · {current.reportingBasis}</p>
        </div>
        <div className="actions">
          <button className="button secondary" type="button" aria-pressed={Boolean(current.savedAt)} onClick={toggleSaved}>
            <Bookmark size={17} /> {current.savedAt ? 'Saved' : 'Save report'}
          </button>
          <button className="button" type="button" onClick={openPdf} disabled={loading}>
            <Download size={17} /> {loading ? 'Opening…' : 'Open PDF'}
          </button>
        </div>
      </div>
      <p className="muted">Created {new Date(current.createdAt).toLocaleString()} · PDF theme: {current.pdfTheme}</p>
      {error && <ErrorState>{error}</ErrorState>}
      {pdfUrl && <div className="saved-pdf-viewer">
        <a className="button" href={pdfUrl} download={current.filename}><Download size={17} /> Download {current.filename}</a>
        <iframe title={`${current.companyName} financial research report`} src={pdfUrl} />
      </div>}
      <p className="muted">This report is private to your account. Financial analysis is for research and educational purposes, not investment advice.</p>
    </div>
  )
}

export default function Report() {
  const { id } = useParams()
  const [remote, setRemote] = useState(null)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    getReport(id).then((value) => {
      if (active) setRemote(value)
    }).catch((failure) => {
      if (active) setError(failure.status === 401 ? 'Sign in to open this private report.' : failure.message)
    }).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [id])

  if (remote) return <SavedReport key={remote.id} report={remote} />
  const sample = researchService.getReport(id)
  if (sample) return <SampleReport id={id} report={sample} />
  if (checking) return <div className="report"><LoadingSkeleton /></div>
  return <EmptyState title="Report unavailable">
    <p>{error || 'This report was not found or is not available to this account.'}</p>
    {error && <ButtonLink to="/login">Sign in</ButtonLink>}
    <ButtonLink to="/dashboard">Open dashboard</ButtonLink>
  </EmptyState>
}
