import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Building2,
  CircleAlert,
  FileText,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'

export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-icon">
        <Activity size={22} />
      </span>
      <span>
        MakeSENSE <small>Equity AI</small>
      </span>
    </Link>
  )
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setOpen(false), [location])
  return (
    <header className="navbar">
      <div className="wrap nav-inner">
        <Brand />
        <button
          className="icon-button mobile-menu"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          id="primary-nav"
          aria-label="Main navigation"
          className={open ? 'nav-controls open' : 'nav-controls'}
        >
          <div className="nav-links">
            <Link to="/">Home</Link>
            <Link to="/#companies">Explore Companies</Link>
            <Link to="/#how-it-works">How It Works</Link>
            <Link to="/#about">About</Link>
          </div>
          <div className="nav-actions">
            <Link to="/login">Login</Link>
            <Link className="button small" to="/dashboard">
              Get Started <ArrowRight size={15} />
            </Link>
          </div>
        </nav>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <Brand />
          <p>
            Understand Companies. Discover Insights. Make Informed Decisions.
          </p>
        </div>
        <nav aria-label="Footer navigation">
          <Link to="/#companies">Explore Companies</Link>
          <Link to="/research">Start Research</Link>
          <Link to="/#about">About</Link>
        </nav>
        <div>
          <p>
            For research and educational purposes. This is not investment
            advice.
          </p>
          <small>© {new Date().getFullYear()} MakeSENSE Equity AI</small>
        </div>
      </div>
    </footer>
  )
}

const sidebarLinks = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/research', 'Company Research', Building2],
  ['/dashboard/recent', 'Recent Analyses', ListChecks],
  ['/dashboard/saved', 'Saved Reports', FolderOpen],
  ['/dashboard/settings', 'Settings', Settings],
]

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="eyebrow">Workspace</div>
      <nav aria-label="Workspace navigation">
        {sidebarLinks.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end>
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-note">
        <ShieldCheck size={17} /> Demo workspace
      </div>
    </aside>
  )
}

export function CompanyCard({ company }) {
  return (
    <article className="card company-card">
      <div className="company-top">
        <span className="tile">
          <Building2 size={20} />
        </span>
        <span className="pill">{company.industry}</span>
      </div>
      <h3>{company.name}</h3>
      <p className="ticker">NSE: {company.ticker}</p>
      <p>{company.description}</p>
      <Link className="text-link" to={'/research?company=' + company.ticker}>
        Analyze Company <ArrowRight size={16} />
      </Link>
    </article>
  )
}

export function EmptyState({ title, children }) {
  return (
    <div className="card state">
      <FileText size={24} />
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  )
}
export function ErrorState({ children }) {
  return (
    <div className="notice error" role="alert">
      <CircleAlert size={18} />
      {children}
    </div>
  )
}
export function LoadingSkeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Loading preview">
      <span />
      <span />
      <span />
    </div>
  )
}
export function DemoNotice({ children }) {
  return (
    <div className="notice">
      <CircleAlert size={17} />
      <div>{children}</div>
    </div>
  )
}
export function ButtonLink({ to, children, secondary = false }) {
  return (
    <Link to={to} className={'button' + (secondary ? ' secondary' : '')}>
      {children}
      <ArrowRight size={17} />
    </Link>
  )
}
export function WorkflowProgress({ stages, active, done, error }) {
  return (
    <ol className="workflow" aria-label="Demo workflow progress">
      {stages.map((label, index) => {
        const status =
          error === index
            ? 'Error'
            : index <= done
              ? 'Previewed'
              : index === active
                ? 'Previewing'
                : 'Waiting'
        return (
          <li key={label}>
            <span className={'workflow-dot ' + status.toLowerCase()}>
              {status === 'Previewing' ? (
                <LoaderCircle size={15} className="spin" />
              ) : (
                index + 1
              )}
            </span>
            <span>{label}</span>
            <small>{status}</small>
          </li>
        )
      })}
    </ol>
  )
}
