# MakeSENSE Equity AI frontend

From this directory, run `npm ci` then `npm run dev`. Use `npm test` for API-service and company-search checks, and `npm run build` for a production bundle. Configure your static host to serve `index.html` for React Router paths.

The public `/sample` page requests a clearly marked fictional `DEMO` PDF. Signup and login use the Express API; filing-backed generation and dashboard history require an account. Report PDFs and saved status are stored in PostgreSQL and can be reopened after a page reload. Access tokens stay in memory; the server restores sessions with an HttpOnly refresh cookie.

During development, Vite proxies `/api/research`, `/api/auth`, and `/api/reports` to `http://localhost:3000`. Set `VITE_BACKEND_URL` in the Vite environment to change the proxy target. In production, serve the frontend and proxy those API paths to Express on the same origin.

The public pages are `/`, `/explore-companies`, `/how-it-works`, `/about`, `/sample`, `/login`, and `/signup`. Protected workspace routes include `/dashboard`, `/research`, and `/reports/:id`. The homepage and company directory use clearly labeled illustrative financial data from `src/showcaseData.js`. There is no live market feed.
