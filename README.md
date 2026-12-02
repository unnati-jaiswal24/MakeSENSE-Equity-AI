# MakeSENSE Equity AI

MakeSENSE is an academic equity-research demo for Indian listed companies. The backend accepts a company symbol, runs a bounded LangGraph workflow against one **synthetic** fixture (`DEMO`), checks calculated financial metrics, and returns a one-page beginner research PDF. The React app provides company discovery pages and browser-local previews, plus company and financial-year selection for the supported backend sample PDF. It does not provide live market data, LLM-generated analysis, investment advice, or authentication.

## Current capabilities

- Search a six-company informational directory in the React/Vite frontend.
- Create and save clearly marked demo previews in browser local storage.
- Request and open/download the actual synthetic backend PDF from the Research workspace.
- Request a PDF from the Express API for the `DEMO` fixture.
- Run LangGraph input validation, intent routing, fixture retrieval, metric calculation, and verification.
- Check the report structure before rendering the PDF.
- Reject unknown fixture symbols, unsupported advice/comparison queries, malformed inputs, and incomplete financial data.

All financial values in the report endpoint come from `server/fixtures/companyFinancialData.json` and are fictional. The homepage's showcase data is also illustrative. Neither is current market data.

## Architecture

```text
React + Vite UI ── local preview/search ── browser localStorage
        └──────── backend sample PDF ───────┐
                                            v

POST /research ── Express ── bounded Python process ── LangGraph
                                           │               ├─ validate + classify
                                           │               ├─ read DEMO JSON fixture
                                           │               ├─ calculate + verify metrics
                                           └─ PDFKit ◀──── report validation
```

The API's Python subprocess has an 8 second timeout and a 1 MiB output limit. The graph is acyclic with a recursion limit of 20. Local research previews remain separate and never claim LangGraph execution. There are no LLM calls or external tools/APIs in the current implementation. See [`documentation/architecture.md`](documentation/architecture.md), [`documentation/architecture_diagram.mmd`](documentation/architecture_diagram.mmd), and [`documentation/workflow_diagram.mmd`](documentation/workflow_diagram.mmd).

## Technology

- Frontend: React 19, React Router, Vite, Recharts, Lucide.
- API and PDF: Node.js, Express 5, PDFKit.
- Workflow: Python 3.10+ and LangGraph.
- Evaluation: pytest and a deterministic Python evaluation runner.

## Setup

Prerequisites: Node.js 20.19+ or 22.12+, Python 3.10+, pip.

Install and run the frontend:

```bash
cd client
npm ci
npm run dev
```

Install and run the API (in another terminal):

```bash
cd server
npm install
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm start
```

Optional environment settings: `PORT` (Express port, default `3000`) and `PYTHON_BIN` (Python executable, default `python3`). No API keys or `.env` file are required. If Python uses a virtual environment, set `PYTHON_BIN` to its interpreter path or activate it before starting Node.

Request the sample PDF:

```bash
curl --fail -X POST http://localhost:3000/research \
  -H 'Content-Type: application/json' \
  -d '{"symbol":"DEMO"}' \
  -o DEMO-equity-research.pdf
```

`POST /research` accepts `{ "symbol": "DEMO" }` or a supported query containing `DEMO`. Pass an optional integer `financialYear` (2023, 2024, or 2025) to choose the ending year. Requests without a year use the latest fixture year. Unknown symbols return 404; invalid input returns 400; unsupported intents and validation failures return a structured error response. The PDF contains a synthetic-data disclaimer.

## Tests and evaluation

From the repository root, with LangGraph and pytest installed:

```bash
python3 -m pytest -q server/tests
python3 -m server.evaluation.run_evaluation
npm --prefix server test
npm --prefix server run report
```

The evaluation runner executes the JSON cases and writes raw results to `server/evaluation/evaluation_results.json`. API, LLM, and external-tool outage cases are marked not applicable because those integrations do not exist. The measured score is limited to deterministic workflow behavior, not answer relevance or live-data reliability. See `server/evaluation/evaluation_summary.md` for the latest run.

For the Python test dependency, install `server/requirements-dev.txt` in the same virtual environment.

The report command builds `documentation/project_report.pdf` from the latest raw evaluation results. Frontend checks:

```bash
cd client
npm test
npm run build
```

## Project materials

- [`documentation/project_audit.md`](documentation/project_audit.md) records verified implementation, gaps, and the work checklist.
- [`documentation/project_report.md`](documentation/project_report.md) is the concise technical report; the PDF is in `documentation/project_report.pdf`.
- [`demo/demo_script.md`](demo/demo_script.md) contains a 4–6 minute walkthrough based on the current app.
- Team names and role descriptions are retained from the original README and were confirmed for inclusion by the project owner.

## Known limitations

- Only `DEMO` is available to the backend report workflow, and its values are synthetic.
- The public company directory and homepage showcase use local illustrative data; only the explicit backend sample action calls the report API.
- There is no LLM, live market API, annual-report retrieval, comparison workflow, database, account system, or frontend PDF-download integration.
- Intent routing is conservative keyword logic, not a trained classifier.
- Current evaluation covers the local graph and its guardrails only.

This academic demo is for research and education, not a recommendation to buy, sell, or hold any security.
