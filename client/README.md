# MakeSENSE Equity AI frontend

From this directory, run `npm ci` then `npm run dev`. Use `npm run build` for a production bundle. Configure your static host to serve `index.html` for React Router paths.

The demo uses fictional financial figures and a local workflow preview. Recent and saved previews are stored in the current browser. Filing retrieval, sign-in, backend verification and PDF download are unavailable in this client. Backend integration belongs in `src/researchService.js`.

The public pages are `/`, `/explore-companies`, `/how-it-works`, `/about`, `/login`, and `/signup`. The homepage showcases clearly labeled simulated financial snapshots from `src/showcaseData.js`. Login and registration are demo entry points. There is no live market feed or account service in this project.
