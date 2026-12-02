import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Landing from './Landing'
import { About, ExploreCompanies, HowItWorks, Signup } from './PublicPages'
import { Dashboard, Research, WorkspaceLayout } from './Workspace'
import Report from './Report'
import { ButtonLink, EmptyState, Navbar } from './components'

export default function App() {
  const { pathname, hash, search } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return (
    <>
      <a className="skip" href="#main-content">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/explore-companies" element={<ExploreCompanies />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/about" element={<About />} />
          <Route path="/signup" element={<Signup />} />
          <Route element={<WorkspaceLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route
              path="/dashboard/recent"
              element={<Dashboard view="recent" />}
            />
            <Route
              path="/dashboard/saved"
              element={<Dashboard view="saved" />}
            />
            <Route
              path="/dashboard/settings"
              element={<Dashboard view="settings" />}
            />
            <Route path="/research" element={<Research key={search} />} />
            <Route path="/reports/:id" element={<Report key={pathname} />} />
          </Route>
          <Route
            path="/login"
            element={
              <div className="wrap section">
                <EmptyState title="Sign-in is unavailable in the sample workspace">
                  <ButtonLink to="/dashboard">Open research workspace</ButtonLink>
                </EmptyState>
              </div>
            }
          />
          <Route
            path="*"
            element={
              <div className="wrap section">
                <EmptyState title="Page not found">
                  <ButtonLink to="/">Back to home</ButtonLink>
                </EmptyState>
              </div>
            }
          />
        </Routes>
      </main>
    </>
  )
}
