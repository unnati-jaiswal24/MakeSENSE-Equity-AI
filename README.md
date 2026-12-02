# MakeSENSE Equity AI
### Autonomous AI-Powered Equity Research Agent

MakeSENSE Equity AI is an autonomous financial research platform designed to automate equity analysis of publicly listed companies in India (NSE and BSE).

Unlike a traditional chatbot, MakeSENSE uses a multi-agent workflow to plan research, retrieve financial data, calculate financial metrics, analyze competitors, identify risks, verify findings and generate structured, evidence-backed equity research reports.

The goal is to reduce manual research effort while improving transparency, consistency, accuracy and reproducibility.

---

## Project Overview

Financial research often requires collecting information from multiple sources, including financial statements, stock market data, annual reports, quarterly results and company disclosures.

MakeSENSE Equity AI addresses this challenge through an autonomous agentic AI system that performs structured financial research with minimal human intervention.

**Input:** Company name or ticker symbol, analysis period and optional competitors.

**Output:** A comprehensive PDF equity research report containing financial metrics, historical trends, peer comparisons, risk analysis, source citations and an execution log.

---

## Key Features

- **Autonomous Research Planning:** Creates a structured research plan based on the selected company and analysis period.
- **Financial Data Acquisition:** Retrieves financial statements, historical prices, quarterly results and company disclosures.
- **Data Normalization:** Standardizes reporting periods, units, currencies and financial statement formats.
- **Financial Analysis:** Calculates revenue growth, profit margins, ROE, ROCE, EPS, P/E, debt-to-equity and free cash flow.
- **Competitor Benchmarking:** Identifies relevant industry peers and compares their financial performance.
- **Bull and Bear Case Analysis:** Evaluates business strengths, weaknesses and potential financial risks.
- **Evidence Verification:** Checks important claims against source documents and independently validates financial calculations.
- **Automated PDF Generation:** Produces structured equity research reports with charts, tables and citations.
- **Execution Tracking:** Maintains tool-call logs, source timestamps, calculation methods and validation results.

---

## Agentic AI Architecture

MakeSENSE Equity AI follows an eight-stage autonomous workflow.

| Stage | Specialized Agent | Responsibility |
|---|---|---|
| 1 | Research Planning Agent | Plans the investigation and creates a data checklist |
| 2 | Data Acquisition Agent | Retrieves financial data and company disclosures |
| 3 | Data Normalization Agent | Cleans and standardizes retrieved information |
| 4 | Financial Analysis Agent | Calculates ratios and analyzes financial trends |
| 5 | Competitor Analysis Agent | Identifies and compares industry peers |
| 6 | Research & Risk Analysis Agent | Generates evidence-supported bull and bear cases |
| 7 | Verification Agent | Validates claims, sources and financial calculations |
| 8 | Report Generation Agent | Generates the final PDF research report |

Stages 4, 5 and 6 are designed to execute in parallel after data normalization.

The verification stage includes independent calculation checks, source matching and bounded retries for failed retrievals.

---

## Technology Stack

| Component | Planned Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Backend | Node.js, Express.js, REST APIs |
| AI & LLM | Gemini API / OpenAI API |
| Agent Orchestration | LangGraph or equivalent stateful workflow orchestrator |
| Financial Calculations | Python / JavaScript |
| Database | PostgreSQL |
| ORM | To be finalized |
| Document Processing | PDF text and table extraction |
| Report Generation | Server-side PDF generation |
| External Data | Authorized financial-data APIs, NSE/BSE disclosures and company investor-relations sources |

*Technology and external API choices are subject to implementation and availability verification.*

---

## System Architecture

The application is organized into the following layers:

1. **Presentation Layer:** React-based interface for company selection, research status, results and report downloads.
2. **API and Job Layer:** Express REST APIs and background job processing for long-running research tasks.
3. **Agent Orchestration Layer:** Stateful workflow managing agent execution, checkpoints, retries and timeouts.
4. **Tool Layer:** Financial-data clients, document extraction, calculation engine and PDF generation.
5. **Data Layer:** PostgreSQL database, document storage and execution logs.
6. **External Sources:** Financial-data APIs, NSE/BSE disclosures and company investor-relations websites.

---

## Project Workflow

```text
       User Input
           |
           v
   Research Planning Agent
           |
           v
   Data Acquisition Agent
           |
           v
   Data Cleaning & Normalization
           |
           v
      Parallel Execution
      /       |        \
     v        v         v
 Financial  Competitor  Research &
 Analysis   Analysis   Risk Analysis
     \        |         /
      \       |        /
           v
    Verification Agent
           |
       Validation
           |
           v
   Report Generation Agent
           |
           v
    Final PDF Research
          Report
```

---

## Team and Responsibilities

| Team Member | Responsibility |
|---|---|
| Unnati Jaiswal | Agent Orchestration, Workflow and Backend |
| Vani Bansal | Financial Data Acquisition, Normalization and Data Model |
| Sumayya Khan | Financial Calculations and Competitor Analysis |
| Prachi Chaurasiya | Verification, Report Generation and Frontend |

---

## Development Roadmap

The proposed MVP follows a four-week development plan.

- **Week 1 – Setup and Data:** Repository setup, API integration, company identification and financial data model.
- **Week 2 – Financial Analysis:** Financial ratio calculations, historical trends and competitor comparisons.
- **Week 3 – Agentic Workflow:** Agent orchestration, research retrieval, verification and failure recovery.
- **Week 4 – Integration and Testing:** PDF generation, frontend integration, evaluation and demonstration.

---

## Evaluation Metrics

The following are proposed project targets, not yet measured results.

| Evaluation Metric | Proposed Target |
|---|---|
| Financial Ratio Accuracy | At least 98% |
| Claims with Valid Citations | At least 95% |
| Required Data Retrieval | At least 90% |
| Competitor Comparison Completeness | At least 90% |
| Report Generation Success | At least 95% |
| Automatic Recovery from Transient Failures | At least 80% |

---

## Project Scope and Limitations

The initial version focuses on Indian equities listed on NSE and BSE.

The MVP focuses on a limited set of companies and financial metrics.

The following are outside the current scope:

- Advanced valuation models.
- Real-time market streaming.
- Portfolio management.
- Brokerage integrations.
- Stock trading and trade execution.

**Disclaimer:** MakeSENSE Equity AI is an academic research project. Its reports are preliminary research aids and do not constitute investment advice, buy/sell recommendations or guaranteed financial predictions.

---

## Run the backend MVP

The backend ships with a synthetic `DEMO` company fixture. It runs research, calculation, verification, and document checks in sequence before generating the PDF. The verification agent checks the arithmetic. The document check agent validates the structured report's company, periods, units, and source reference before rendering. A failed check returns HTTP 422 with findings.

```bash
cd server
npm install
npm start
```

In another terminal:

```bash
curl --fail -X POST http://localhost:3000/research -H 'Content-Type: application/json' -d '{"symbol":"DEMO"}' -o DEMO-equity-research.pdf
```

The three-page sample PDF includes a report-details panel, lavender metric cards, a two-year revenue chart and comparison table, a glossary, and fictional NSE/BSE closing prices. It shows 20% revenue growth, 15% net profit margin, and a 0.40x debt-to-equity ratio. See the [frontend setup guide](client/README.md) to run the research workspace.

## Current Development Status

The project is under development. Features, integrations and evaluation targets described above represent the planned system unless explicitly marked as implemented.

---

## License

To be decided.