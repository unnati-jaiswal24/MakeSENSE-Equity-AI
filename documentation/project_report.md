# MakeSENSE Equity AI - Technical Project Report

**System.** React/Vite provides public company discovery, signup/login, protected research, and API-backed private report history. Express uses Prisma 7 with PostgreSQL for users, per-device sessions, refresh-token hashes, and owner-scoped PDFs. Filing-backed report generation runs a bounded Python LangGraph workflow. The catalog contains audited consolidated filing records for ten listed companies and a separate public synthetic DEMO sample. The workflow loads matching data/evidence, calculates YoY and two-year metrics separately, verifies provenance and arithmetic, and runs a document check before PDFKit renders a one-page PDF. The PDF is saved only after it is complete.

**Authentication and schema.** bcryptjs hashes passwords. A 10-minute signed JWT is kept in browser memory; an HttpOnly, SameSite=Lax refresh cookie rotates, while only its hash is stored. Protected requests check signature, issuer, audience, expiration, and live session state. Every report query is scoped by both report ID and the authenticated user ID. The 4NF decomposition, functional dependencies, session/report multivalued dependencies, and token flow are documented with a diagram in [`authentication-and-4nf.md`](authentication-and-4nf.md).

**AI path.** Gemini Writer and Reviewer are optional and disabled unless `MAKESENSE_AI_DRAFT=1` is set. Source excerpts are treated as untrusted data. A deterministic check validates evidence IDs, company/year/basis, explicit financial figures, years, trend direction, and selected unsupported or instruction-like wording before the model Reviewer. One revision is permitted. Only a locally checked, reviewer-approved narrative is attached to the report. If Gemini is disabled, the deterministic rules-based report is retained. If AI drafting or review fails, or the draft remains unsupported, the request fails closed without a PDF. No live Gemini evaluation was run.

**Guardrails and Evaluations.** The implementation and test mapping is in [`project_audit.md`](project_audit.md). The repeatable offline workflow set has 22 cases: 19 applicable; live provider/outage behavior is not run in that suite. The latest run passed 19/19 applicable cases with 100% expected-intent routing and 6.097 ms mean in-process graph latency. The separate filing smoke test passed 30 company-year pairs across ten companies. Python, API, and frontend suites passed 36, 23, and 13 tests; an isolated `makesense_test` database integration run passed signup/session/report-ownership checks after applying both migrations. Writer/Reviewer cases use mocked responses; these results do not claim live model grounding or real-time data quality.

**Safety and limits.** Filing facts and citations are curated local records and are not fetched or refreshed during requests. Missing metrics and comparisons across marked comparability breaks remain unavailable. The local AI-text check is deterministic but cannot fully prove every qualitative statement semantically. PostgreSQL stores PDF bytes for this initial implementation; retention quotas and a UI to revoke other device sessions remain future work. This academic research product is not a recommendation to buy, sell, or hold securities.

**Team contributions.** Names and roles below are retained from the project README and confirmed for inclusion by the project owner; this report does not independently audit individual commit history.

| Team member | Responsibilities | Contributions |
|---|---|---|
| Unnati Jaiswal | Agent orchestration, workflow and backend | Workflow and backend implementation |
| Vani Bansal | Financial data acquisition, normalization and data model | Data model and acquisition/normalization work |
| Sumayya Khan | Financial calculations and competitor analysis | Calculation and competitor analysis work |
| Prachi Chaurasiya | Verification, report generation and frontend | Verification, report and frontend work |
