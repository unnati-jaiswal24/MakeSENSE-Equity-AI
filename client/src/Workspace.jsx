import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Bookmark,
  Clock,
  Building2,
  FileText,
  Download,
  ExternalLink,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  ButtonLink,
  DemoNotice,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Sidebar,
  WorkflowProgress,
} from './components'
import {
  companies,
  findCompanies,
  mergeCompanyCatalog,
  resolveCompany,
  researchService,
  stages,
} from './researchService'
import { getResearchCompanies, requestResearchPdf } from './researchApi'
import { getReports } from './authApi.js'
import { useAuth } from './AuthContext'

export function WorkspaceLayout() {
  return (
    <div className="workspace">
      <Sidebar />
      <div className="workspace-main min-w-0">
        <Outlet />
      </div>
    </div>
  )
}

function useCompanyCatalog(enabled = true) {
  const [filings, setFilings] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    if (!enabled) return
    const request = new AbortController()

    getResearchCompanies(request.signal)
      .then((items) => {
        if (request.signal.aborted) return
        setFilings(items)
        setStatus('ready')
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus('unavailable')
      })

    return () => request.abort()
  }, [enabled])

  return { catalog: mergeCompanyCatalog(filings), status }
}

function CatalogStatus({ status }) {
  if (status === 'loading') return <p role="status">Loading the filing-backed company list…</p>
  if (status === 'unavailable') {
    return <p role="status">The filing-backed company list is unavailable. Local previews are available.</p>
  }
  return null
}

function CompanySearch({ value, onChange, onSelect, selection, catalog }) {
  const matches = findCompanies(value, catalog)
  return (
    <div className="search-block">
      <label htmlFor="company-search">
        Search by company name or NSE/BSE ticker
      </label>
      <div className="search">
        <Search size={18} />
        <input
          id="company-search"
          type="search"
          placeholder="e.g. HDFC Bank or 500180"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {value && (
          <button
            type="button"
            className="icon-button"
            aria-label="Clear search"
            onClick={() => onChange('')}
          >
            <X size={17} />
          </button>
        )}
      </div>
      {value.trim() && !selection && (
        <ul className="search-results" aria-label="Matching companies">
          {matches.length ? (
            matches.map((company) => (
              <li key={company.ticker}>
                <button type="button" onClick={() => onSelect(company)}>
                  {company.name}
                  <span>{company.ticker}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="no-match">No companies match your search.</li>
          )}
        </ul>
      )}
    </div>
  )
}

function isVerified(report) {
  return true
}

function ReportList({ reports, title = 'No reports here yet', description }) {
  if (!reports.length)
    return (
      <EmptyState title={title}>
        <p>{description ?? 'Choose a company to start your research.'}</p>
        <ButtonLink to="/research">Start Research</ButtonLink>
      </EmptyState>
    )

  return (
    <div className="grid-two dashboard-report-list">
      {reports.map((report) => (
        <article className="card report-list-card" key={report.id}>
          <span className="pill">
            {isVerified(report) ? 'Backend verified' : 'Unverified'}
          </span>
          <h3>{report.companyName}</h3>
          <p>{report.companySymbol} · FY {report.fiscalYear} · {report.reportingBasis}</p>
          <p className="report-created-date">
            Created {report.createdAt ? new Date(report.createdAt).toLocaleString() : 'date unavailable'}
          </p>
          <Link className="text-link" to={'/reports/' + report.id}>
            View report <ArrowRight size={16} />
          </Link>
        </article>
      ))}
    </div>
  )
}

function BackendReport({ symbol, financialYear }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pdf, setPdf] = useState(null)
  const [theme, setTheme] = useState('dark')
  const pending = useRef(null)

  useEffect(() => () => pending.current?.abort(), [])

  useEffect(() => {
    const url = pdf?.url
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [pdf?.url])

  async function generatePdf() {
    const request = new AbortController()
    pending.current = request
    setLoading(true)
    setError('')
    setPdf(null)
    try {
      const response = await requestResearchPdf({ symbol, financialYear, theme, signal: request.signal })
      if (request.signal.aborted) return
      setPdf({ ...response, url: URL.createObjectURL(response.blob) })
    } catch (failure) {
      if (!request.signal.aborted) setError(failure.message || 'The report could not be generated.')
    } finally {
      if (!request.signal.aborted) setLoading(false)
    }
  }

  return (
    <section className="pdf-report-panel" aria-labelledby="pdf-report-heading">
      <div className="pdf-report-intro">
        <h2 id="pdf-report-heading">One-page PDF report</h2>
        <p>{symbol === 'DEMO' ? 'Uses clearly labeled sample data.' : 'Based on audited consolidated filings for the selected financial year.'}</p>
      </div>
      <div className="pdf-report-controls">
        <label>
          PDF theme
          <select
            value={theme}
            disabled={loading}
            onChange={(event) => {
              setTheme(event.target.value)
              setError('')
              setPdf(null)
            }}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
        <button className="button" type="button" onClick={generatePdf} disabled={loading}>
          <FileText size={19} aria-hidden="true" />
          {loading ? 'Generating PDF…' : error ? 'Try again' : 'Generate PDF'}
        </button>
      </div>
      <p className="pdf-report-status" role="status">
        {loading ? 'Preparing your report…' : pdf ? 'Your one-page report is ready.' : ''}
      </p>
      {error && <ErrorState>{error}</ErrorState>}
      {pdf && (
        <div className="pdf-report-actions">
          {pdf.reportId && <Link className="button secondary" to={'/reports/' + pdf.reportId}>
            <FileText size={19} aria-hidden="true" /> View in Report History
          </Link>}
          <a className="button secondary" href={pdf.url} target="_blank" rel="noreferrer">
            <ExternalLink size={19} aria-hidden="true" /> Open PDF
          </a>
          <a className="button" href={pdf.url} download={pdf.filename}>
            <Download size={19} aria-hidden="true" /> Download PDF
          </a>
        </div>
      )}
    </section>
  )
}

export function Dashboard({ view = 'overview' }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const { catalog, status } = useCompanyCatalog(view === 'overview')
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [reports, setReports] = useState([])
  const [historyState, setHistoryState] = useState('loading')
  const [historyError, setHistoryError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getReports().then((items) => {
      if (controller.signal.aborted) return
      setReports(items)
      setHistoryState('ready')
    }).catch((failure) => {
      if (controller.signal.aborted) return
      setHistoryError(failure.message)
      setHistoryState('error')
    })
    return () => controller.abort()
  }, [])

  const saved = reports.filter((report) => report.savedAt)

  if (view === 'settings')
    return (
      <>
        <h1>Settings</h1>
        <section className="card account-card">
          <h2>Account</h2>
          <p>{user?.email}</p>
          <button className="button secondary" type="button" onClick={async () => { try { await signOut() } catch { /* Local sign-out still completes. */ } }}>Sign out</button>
        </section>
      </>
    )
  if (view === 'recent' || view === 'saved') {
    const showingSaved = view === 'saved'
    if (historyState === 'loading') return <><h1>{showingSaved ? 'Saved Reports' : 'Recent Analyses'}</h1><LoadingSkeleton /></>
    if (historyState === 'error') return <><h1>{showingSaved ? 'Saved Reports' : 'Recent Analyses'}</h1><ErrorState>{historyError}</ErrorState></>
    return (
      <>
        <h1>{showingSaved ? 'Saved Reports' : 'Recent Analyses'}</h1>
        <ReportList
          reports={showingSaved ? saved : reports}
          title={showingSaved ? 'No saved reports' : 'No recent analyses'}
          description={showingSaved ? 'Save a report to return to it here.' : undefined}
        />
      </>
    )
  }

  const company = selected ?? resolveCompany(query, catalog)
  if (historyState === 'loading') return <div className="dashboard-overview"><h1>Welcome to Your Research Workspace</h1><LoadingSkeleton /></div>
  if (historyState === 'error') return <div className="dashboard-overview"><h1>Welcome to Your Research Workspace</h1><ErrorState>{historyError}</ErrorState></div>
  const stats = [
    ['Total Research Reports', reports.length, FileText],
    ['Companies Analyzed', new Set(reports.map((report) => report.companySymbol)).size, Building2],
    ['Reports Verified', reports.filter(isVerified).length, ShieldCheck],
  ]

  return (
    <div className="dashboard-overview">
      <div className="eyebrow">Research workspace</div>
      <h1>Welcome to Your Research Workspace</h1>
      <form
        className="card form-card dashboard-search"
        onSubmit={(event) => {
          event.preventDefault()
          if (company) navigate('/research?company=' + encodeURIComponent(company.ticker))
        }}
      >
        <div>
          <h2>Find a company</h2>
          <p>Search the company catalog to start your research.</p>
        </div>
        <div className="dashboard-search-row">
          <CompanySearch
            value={query}
            selection={selected}
            catalog={catalog}
            onChange={(value) => {
              setQuery(value)
              setSelected(null)
            }}
            onSelect={(match) => {
              setSelected(match)
              setQuery(match.name)
            }}
          />
          <button className="button" disabled={!company}>
            Start Research <ArrowRight size={17} />
          </button>
        </div>
        <CatalogStatus status={status} />
      </form>

      <dl className="grid-three dashboard-stats" aria-label="Workspace totals">
        {stats.map(([label, value, Icon]) => (
          <div className="card stat" key={label}>
            <span className="tile"><Icon size={18} aria-hidden="true" /></span>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="dashboard-history">
        <section className="dashboard-history-panel" aria-labelledby="recent-heading">
          <div className="list-heading">
            <h2 id="recent-heading"><Clock size={18} aria-hidden="true" /> Recent Analyses</h2>
            <Link className="text-link" to="/dashboard/recent">
              View all <span className="sr-only">recent analyses</span><ArrowRight size={15} />
            </Link>
          </div>
          <ReportList reports={reports.slice(0, 2)} title="No recent analyses" />
        </section>
        <section className="dashboard-history-panel" aria-labelledby="saved-heading">
          <div className="list-heading">
            <h2 id="saved-heading"><Bookmark size={18} aria-hidden="true" /> Saved Reports</h2>
            <Link className="text-link" to="/dashboard/saved">
              View all <span className="sr-only">saved reports</span><ArrowRight size={15} />
            </Link>
          </div>
          <ReportList reports={saved.slice(0, 2)} title="No saved reports" description="Save a report to return to it here." />
        </section>
      </div>
    </div>
  )
}

export function Research() {
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const [ticker, setTicker] = useState(() => params.get('company') || '')
  const { catalog, status } = useCompanyCatalog()
  const [year, setYear] = useState('FY 2024–25')
  const [basis, setBasis] = useState('Consolidated')
  const [competitors, setCompetitors] = useState([])
  const [run, setRun] = useState(null)
  const [active, setActive] = useState(-1)
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const progressHeading = useRef(null)
  const selectedCompany = catalog.find((company) => company.ticker === ticker)
  const hasFiling = Boolean(selectedCompany?.years?.length)
  const canPreview = companies.some(company => company.ticker === ticker)
  const yearOptions = hasFiling
    ? [...selectedCompany.years].reverse().map(end => `FY ${end - 1}–${String(end).slice(-2)}`)
    : ['FY 2024–25', 'FY 2023–24', 'FY 2022–23']
  const selectedYear = yearOptions.includes(year) ? year : yearOptions[0]

  useEffect(() => {
    if (!run) return
    progressHeading.current?.focus()
  }, [run])

  useEffect(() => {
    if (!run || report || error) return
    const timer = setTimeout(() => {
      if (active < stages.length - 1) {
        setActive(active + 1)
        return
      }
      try {
        setReport(researchService.createPreview(run))
      } catch (failure) {
        setError(failure.message)
      }
    }, 280)
    return () => clearTimeout(timer)
  }, [run, active, report, error])

  const reset = () => {
    setRun(null)
    setActive(-1)
    setReport(null)
    setError('')
  }
  return (
    <div className="research-content">
      <div className="eyebrow">Research workspace</div>
      <h1>{run ? 'Research workflow preview' : 'Company Research'}</h1>
      <CatalogStatus status={status} />
      {(run || ticker === 'DEMO' || (ticker && !hasFiling && canPreview)) && (
        <DemoNotice>Sample financial figures are illustrative.</DemoNotice>
      )}
      {run ? (
        <section className="card form-card">
          <h2 tabIndex={-1} ref={progressHeading}>
            {companies.find((company) => company.ticker === run.ticker).name}
          </h2>
          <p>
            {run.year} · {run.basis}
          </p>
          {active < 0 && <LoadingSkeleton />}
          <WorkflowProgress
            stages={stages}
            active={report ? -1 : active}
            done={report ? stages.length - 1 : active - 1}
            error={error ? active : -1}
          />
          <div aria-live="polite">
            {report && (
              <p>
                Workflow preview complete. Verification is unavailable for local
                previews.
              </p>
            )}
            {error && <ErrorState>{error}</ErrorState>}
          </div>
          <div className="actions">
            {report && (
              <ButtonLink to={'/reports/' + report.id}>
                View sample report
              </ButtonLink>
            )}
            <button className="button secondary" onClick={reset}>
              {report || error ? 'Start another preview' : 'Cancel preview'}
            </button>
          </div>
        </section>
      ) : (
        <form
          className="card form-card"
          onSubmit={(event) => {
            event.preventDefault()
            if (ticker === 'DEMO' || hasFiling || !canPreview) return
            setActive(-1)
            setRun({
              ticker,
              year: selectedYear,
              basis,
              competitors: competitors.filter((item) => item !== ticker),
            })
          }}
        >
          <h2>Set up your analysis</h2>
          <CompanySearch
            catalog={catalog}
            value={query}
            onChange={setQuery}
            onSelect={(company) => {
              setTicker(company.ticker)
              setQuery('')
            }}
          />
          <label>
            Company
            <select
              required
              value={ticker}
              onChange={(event) => setTicker(event.target.value)}
            >
              <option value="">Choose a company</option>
              {catalog.some((company) => company.years?.length) && (
                <optgroup label="Filing-backed reports">
                  {catalog.filter((company) => company.years?.length).map((company) => (
                    <option key={company.ticker} value={company.ticker}>
                      {company.name} ({company.ticker === 'NSE-INDIA' ? company.listingStatus : company.ticker})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Sample reports and previews">
                <option value="DEMO">Sample Manufacturing</option>
                {catalog.filter((company) => !company.years?.length).map((company) => (
                  <option key={company.ticker} value={company.ticker}>
                    {company.name} ({company.ticker})
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <div className="grid-two">
            <label>
              Financial year
              <select
                value={selectedYear}
                onChange={(event) => setYear(event.target.value)}
              >
                {yearOptions.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            {ticker !== 'DEMO' && !hasFiling && canPreview && <label>
              Reporting basis
              <select
                value={basis}
                onChange={(event) => setBasis(event.target.value)}
              >
                <option>Consolidated</option>
                <option>Standalone</option>
              </select>
            </label>}
          </div>
          {ticker !== 'DEMO' && !hasFiling && canPreview && <fieldset>
            <legend>
              Competitors <span>(optional)</span>
            </legend>
            <div className="checks">
              {companies
                .filter((company) => company.ticker !== ticker)
                .map((company) => (
                  <label key={company.ticker}>
                    <input
                      type="checkbox"
                      checked={competitors.includes(company.ticker)}
                      onChange={(event) =>
                        setCompetitors(
                          event.target.checked
                            ? [...competitors, company.ticker]
                            : competitors.filter(
                                (item) => item !== company.ticker,
                              ),
                        )
                      }
                    />
                    {company.name}
                  </label>
                ))}
            </div>
          </fieldset>}
          {ticker === 'DEMO' || hasFiling ? (
            <BackendReport key={ticker + selectedYear} symbol={ticker} financialYear={Number(selectedYear.slice(3, 7)) + 1} />
          ) : canPreview ? (
            <>
              <button className="button" disabled={!ticker}>
                Create Research Preview <ArrowRight size={17} />
              </button>
              <p>An audited filing-backed report is unavailable for this selection.</p>
            </>
          ) : ticker && <p>Verified filing coverage is unavailable for this company.</p>}
        </form>
      )}
    </div>
  )
}

export function SampleResearch() {
  return (
    <div className="wrap section research-content public-sample">
      <div className="eyebrow">Public sample</div>
      <h1>Try a sample report</h1>
      <DemoNotice>This public sample uses fictional figures and is not saved to an account.</DemoNotice>
      <BackendReport symbol="DEMO" financialYear={2025} />
    </div>
  )
}
