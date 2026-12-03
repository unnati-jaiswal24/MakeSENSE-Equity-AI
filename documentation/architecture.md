# System architecture

The public React pages read the supported company/year catalog from `GET /api/research/companies`. Signup and login create a PostgreSQL user and a per-device session. The browser keeps only the short-lived access JWT in memory; refresh is done with a rotating HttpOnly cookie. Workspace routes are protected and restore the session after a reload.

Filing-backed `POST /api/research` requires a live session. Express invokes the bounded Python/LangGraph workflow, performs the document/evidence check, renders the PDF, then stores its bytes and metadata in the authenticated user's `Report` row. It returns the private report ID in `X-Report-Id`. The public `DEMO` request remains a separate non-persisted synthetic sample. The PDF theme is independent of the website theme. Company/year changes replace the keyed report panel and abort any request it owns.

`GET /api/reports`, `GET /api/reports/:id`, `GET /api/reports/:id/pdf`, and `PATCH /api/reports/:id/saved` all scope their queries by the authenticated user ID. Foreign and missing IDs both return 404. Report responses use `private, no-store`; PDFs are stored as PostgreSQL bytes for this initial implementation.

Express validates JSON field types, PDF theme, and ending year, and applies an 8 KiB body limit. It starts `server/langgraph/cli.py` as a bounded subprocess. The Python graph validates the symbol and supported intent, loads the selected local filing or synthetic DEMO fixture, computes metrics, and verifies calculations and source provenance. Filing facts must match the selected company, fiscal year, consolidated basis, INR currency, source locator, and normalized value. YoY and two-year changes are separate; comparability breaks and missing values produce unavailable metrics.

After verification the graph loads period-matched evidence. With `MAKESENSE_AI_DRAFT=1`, the Writer creates a cited draft, deterministic code checks citations, company, years, figures and trend direction, and the Reviewer checks remaining claims. One revision is allowed. No text is attached to the report unless it passes both checks. With the flag disabled, the graph keeps the deterministic rules-based report and makes no provider call. AI-provider errors and rejected drafts fail closed; the API does not silently fall back from an AI-enabled request.

Before PDFKit renders, `documentCheckAgent` validates the report shape and any approved AI evidence IDs against the selected company/year evidence. A failure prevents rendering. The PDF includes filing citations and links when filing-backed; DEMO remains labeled synthetic. The Python process is capped at 8 seconds in deterministic mode or 60 seconds in AI mode, with a 1 MiB stdout limit. LangGraph recursion is capped at 20 steps.

## Existing tools

- Filing catalog loader and provenance validator: `server/langgraph/filing_data.py`.
- Metric calculator and verifier: `server/langgraph/graph.py`.
- AI Writer, deterministic draft validator, and AI Reviewer: `server/langgraph/llm_writer.py`, `draft_validation.py`, and `llm_reviewer.py`.
- Document/evidence validator and PDF generator: `server/src/services/pdfInspector.js` and `pdfGenerator.js`.
- Optional offline 10-company × 3-year smoke check: `python3 -m server.evaluation.smoke_filings`.

The filing catalog is local and curated, not refreshed at request time. No live market feed or live Gemini evaluation is claimed.

See [`authentication-and-4nf.md`](authentication-and-4nf.md) for the session token rotation, CSRF/CORS policy, ownership rules, schema diagram, and 4NF explanation.
