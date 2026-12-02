# MakeSENSE Equity AI frontend

From this directory, run `npm ci` then `npm run dev`. Use `npm test` for API-service and company-search checks, and `npm run build` for a production bundle. Configure your static host to serve `index.html` for React Router paths.

The company research preview uses fictional financial figures and a local preview workflow. Recent and saved previews are stored in the current browser and do not call LangGraph. In the Research workspace, select **Demo Manufacturing (DEMO)** and a financial year, then click **Generate Report**. The app requests a single-page A4 PDF from `POST /api/research` and offers open/download links. Listed-company reports remain browser previews. Backend failures are shown in the UI.

During development, Vite proxies `/api/research` to `http://localhost:3000`. Set `VITE_BACKEND_URL` in the Vite environment to change the proxy target. In production, serve the frontend and proxy `/api/research` to the Express backend on the same origin. The Express endpoint does not enable cross-origin browser requests itself.

The public pages are `/`, `/explore-companies`, `/how-it-works`, `/about`, `/login`, and `/signup`. The workspace routes include `/dashboard`, `/research`, and recent/saved report views. The homepage and company directory use clearly labeled illustrative financial data from `src/showcaseData.js`. Login and registration are demo entry points. There is no live market feed or account service in this project.
