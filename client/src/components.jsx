import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Building2,
  CircleAlert,
  FileText,
  FolderOpen,
  Github,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react'
import { showcaseData } from './showcaseData'
import { useAuth } from './AuthContext'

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

const publicLinks = [
  ['/', 'Home'],
  ['/explore-companies', 'Explore Companies'],
  ['/dashboard', 'Dashboard'],
  ['/how-it-works', 'How It Works'],
  ['/about', 'About'],
]
const repository = 'https://github.com/unnati-jaiswal24/MakeSENSE-Equity-AI'

const themePreference = 'makesense-site-theme'

function ThemeToggle() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(themePreference) === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const dark = theme === 'dark'
  const label = dark ? 'Switch website to light theme' : 'Switch website to dark theme'

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(themePreference, theme)
    } catch {
      // The current page still applies the theme when storage is unavailable.
    }
  }, [theme])

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  )
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  useEffect(() => setOpen(false), [location])
  return (
    <header className="navbar">
      <div className="wrap nav-inner">
        <Brand />
        <ThemeToggle />
        <button
          type="button"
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
            {publicLinks.map(([to, label]) => (
              <NavLink to={to} key={to} end>{label}</NavLink>
            ))}
          </div>
          <div className="nav-actions">
            {user ? <>
              <NavLink to="/dashboard">My workspace</NavLink>
              <button className="button small" type="button" disabled={signingOut} onClick={async () => {
                setSigningOut(true)
                try { await signOut() } catch { /* The local session is cleared even if the network is unavailable. */ }
                finally { setSigningOut(false); navigate('/') }
              }}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
            </> : <>
              <NavLink to="/login">Login</NavLink>
              <NavLink className="button small" to="/signup">
                Get Started <ArrowRight size={15} />
              </NavLink>
            </>}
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
        <div className="footer-brand">
          <Brand />
          <p>Understand listed Indian companies with financial comparisons and plain-language explanations.</p>
          <p>AI-powered equity research for curious investors.</p>
        </div>
        <nav aria-label="Footer navigation">
          <h2>Navigate</h2>
          {publicLinks.map(([to, label]) => <Link to={to} key={to}>{label}</Link>)}
        </nav>
        <div className="footer-links">
          <h2>Resources</h2>
          <a href={repository + '#readme'}>Documentation</a>
          <a className="footer-github" href={repository}>
            <Github size={18} aria-hidden="true" /> GitHub Repository
          </a>
        </div>
        <div className="footer-bottom">
          <small>© {new Date().getFullYear()} MakeSENSE Equity AI</small>
          <p>For research and education. This is not investment advice.</p>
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
    </aside>
  )
}

export function CompanyCard({ company }) {
  const sample = showcaseData.find((entry) => entry.company.ticker === company.ticker && Number.isFinite(entry.price))
  const movement = sample ? ((sample.price - sample.previousClose) / sample.previousClose) * 100 : null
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
      {sample ? (
        <div className="directory-sample" aria-label="Illustrative stock information">
          <div className="directory-sample-heading">
            <span className="pill">Sample data</span>
            <span>{sample.date}</span>
          </div>
          <div className="directory-sample-price">
            <strong>₹{sample.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            <span className={movement < 0 ? 'negative' : 'positive'}>
              {movement > 0 ? '+' : ''}{movement.toFixed(2)}%
            </span>
          </div>
        </div>
      ) : (
        <p className="directory-data-unavailable">Sample stock figures unavailable.</p>
      )}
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
    <ol className="workflow" aria-label="Sample workflow progress">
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
