import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  FileText,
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
  researchService,
  stages,
} from './researchService'

export function WorkspaceLayout() {
  return (
    <div className="wrap workspace">
      <Sidebar />
      <div className="workspace-main min-w-0">
        <Outlet />
      </div>
    </div>
  )
}

function CompanySearch({ value, onChange, onSelect }) {
  const matches = findCompanies(value)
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
      {value.trim() && (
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

function ReportList({ reports }) {
  if (!reports.length)
    return (
      <EmptyState title="No reports here yet">
        <p>Start a demo analysis to see a company report in your workspace.</p>
        <ButtonLink to="/research">Start Research</ButtonLink>
      </EmptyState>
    )
  return (
    <div className="grid-two">
      {reports.map((report) => (
        <article className="card report-list-card" key={report.id}>
          <span className="pill">Demo preview</span>
          <h3>{report.company.name}</h3>
          <p>
            {report.year} · {report.basis}
          </p>
          <Link className="text-link" to={'/reports/' + report.id}>
            View report <ArrowRight size={16} />
          </Link>
        </article>
      ))}
    </div>
  )
}

export function Dashboard({ view = 'overview' }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const navigate = useNavigate()
  const reports = researchService.listReports()
  if (view === 'settings')
    return (
      <>
        <h1>Settings</h1>
        <DemoNotice>
          Demo history and saved reports are stored in this browser. Sign-in and
          account settings are unavailable in demo mode.
        </DemoNotice>
      </>
    )
  if (view === 'recent' || view === 'saved') {
    const ids = view === 'saved' ? researchService.listSaved() : []
    return (
      <>
        <h1>{view === 'saved' ? 'Saved Reports' : 'Recent Analyses'}</h1>
        <ReportList
          reports={
            view === 'saved'
              ? reports.filter((report) => ids.includes(report.id))
              : reports
          }
        />
      </>
    )
  }
  const stats = [
    ['Total Research Reports', reports.length, FileText],
    [
      'Companies Analyzed',
      new Set(reports.map((report) => report.company.ticker)).size,
      Building2,
    ],
    [
      'Reports Verified',
      reports.filter((report) => report.verification?.status === 'approved')
        .length,
      ShieldCheck,
    ],
  ]
  return (
    <>
      <div className="eyebrow">Demo workspace</div>
      <h1>Welcome to Your Research Workspace</h1>
      <DemoNotice>
        Demo mode. Workspace totals describe local previews. Live company
        reports and verification are unavailable.
      </DemoNotice>
      <div className="grid-three stats">
        {stats.map(([label, value, Icon]) => (
          <div className="card stat" key={label}>
            <Icon size={20} />
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <form
        className="card form-card"
        onSubmit={(event) => {
          event.preventDefault()
          const ticker = selected || findCompanies(query)[0]?.ticker
          if (ticker) navigate('/research?company=' + ticker)
        }}
      >
        <h2>Find a company</h2>
        <CompanySearch
          value={query}
          onChange={(value) => {
            setQuery(value)
            setSelected('')
          }}
          onSelect={(company) => {
            setSelected(company.ticker)
            setQuery(company.name)
          }}
        />
        <button
          className="button"
          disabled={
            !selected && (!query.trim() || !findCompanies(query).length)
          }
        >
          Analyze <ArrowRight size={17} />
        </button>
      </form>
      <div className="list-heading">
        <h2>Recent analyses</h2>
        <Link className="text-link" to="/dashboard/recent">
          View all <ArrowRight size={15} />
        </Link>
      </div>
      <ReportList reports={reports.slice(0, 4)} />
    </>
  )
}

export function Research() {
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const [ticker, setTicker] = useState(
    () =>
      companies.find((company) => company.ticker === params.get('company'))
        ?.ticker || '',
  )
  const [year, setYear] = useState('FY 2024–25')
  const [basis, setBasis] = useState('Consolidated')
  const [competitors, setCompetitors] = useState([])
  const [run, setRun] = useState(null)
  const [active, setActive] = useState(-1)
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const progressHeading = useRef(null)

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
    <>
      <div className="eyebrow">Research workspace</div>
      <h1>{run ? 'Research workflow preview' : 'Company Research'}</h1>
      <DemoNotice>
        <strong>Mock mode.</strong> This preview uses fictional financials. It
        does not retrieve filings, run AI analysis or verify findings.
      </DemoNotice>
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
                Workflow preview complete. Verification is unavailable in demo
                mode.
              </p>
            )}
            {error && <ErrorState>{error}</ErrorState>}
          </div>
          <div className="actions">
            {report && (
              <ButtonLink to={'/reports/' + report.id}>
                View demo report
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
            setActive(-1)
            setRun({
              ticker,
              year,
              basis,
              competitors: competitors.filter((item) => item !== ticker),
            })
          }}
        >
          <h2>Set up your analysis</h2>
          <CompanySearch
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
              {companies.map((company) => (
                <option key={company.ticker} value={company.ticker}>
                  {company.name} ({company.ticker})
                </option>
              ))}
            </select>
          </label>
          <div className="grid-two">
            <label>
              Financial year
              <select
                value={year}
                onChange={(event) => setYear(event.target.value)}
              >
                {['FY 2024–25', 'FY 2023–24', 'FY 2022–23'].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Reporting basis
              <select
                value={basis}
                onChange={(event) => setBasis(event.target.value)}
              >
                <option>Consolidated</option>
                <option>Standalone</option>
              </select>
            </label>
          </div>
          <fieldset>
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
          </fieldset>
          <button className="button" disabled={!ticker}>
            Start Analysis <ArrowRight size={17} />
          </button>
        </form>
      )}
    </>
  )
}
