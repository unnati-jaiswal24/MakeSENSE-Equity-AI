from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path
from typing import Any, Literal, TypedDict

from langgraph.graph import END, START, StateGraph

if __package__:
    from .draft_validation import validate_draft
    from .filing_data import evidence_for, load_company
else:
    from draft_validation import validate_draft
    from filing_data import evidence_for, load_company

FIXTURE_PATH = Path(__file__).resolve().parents[1] / "fixtures" / "companyFinancialData.json"
EVIDENCE_PATH = FIXTURE_PATH.with_name("evidence.json")


class ResearchState(TypedDict, total=False):
    draft: dict[str, Any]
    review: dict[str, Any]
    revision_count: int
    symbol: str
    query: str
    financial_year: int | None
    intent: str
    company_data: dict[str, Any]
    report: dict[str, Any]
    status: str
    error: str
    findings: list[str]
    execution_log: list[dict[str, str]]
    evidence: list[dict[str, Any]]


def _record(state: ResearchState, node: str, outcome: str) -> list[dict[str, str]]:
    return [*state.get("execution_log", []), {"node": node, "outcome": outcome}]


def _percentage_change(previous: float, current: float) -> float | None:
    return None if previous == 0 else ((current - previous) * 100 / previous)


def validate_input(state: ResearchState) -> ResearchState:
    raw_symbol = state.get("symbol", "")
    raw_query = state.get("query", "")
    if not isinstance(raw_symbol, str) or not isinstance(raw_query, str):
        return {"status": "error", "error": "Symbol and query must be text.", "execution_log": _record(state, "validate_input", "invalid_type")}
    symbol = raw_symbol.strip().upper()
    query = raw_query.strip()
    if len(query) > 500 or len(symbol) > 20:
        return {"status": "error", "error": "Input is too long.", "execution_log": _record(state, "validate_input", "too_long")}
    if not symbol and query:
        match = re.search(r"\b(DEMO)\b", query, re.IGNORECASE)
        symbol = match.group(1).upper() if match else ""
    if not symbol and not query:
        return {"status": "error", "error": "A company symbol or research query is required.", "execution_log": _record(state, "validate_input", "empty")}
    if symbol and not re.fullmatch(r"[A-Z0-9.-]{1,20}", symbol):
        return {"status": "error", "error": "Company symbol contains invalid characters.", "execution_log": _record(state, "validate_input", "invalid_symbol")}
    return {"symbol": symbol, "query": query, "execution_log": _record(state, "validate_input", "accepted")}


def classify_intent(state: ResearchState) -> ResearchState:
    text = state.get("query", "").lower()
    unsupported_terms = ("buy", "sell", "guarantee", "price target", "forecast", "compare")
    if any(term in text for term in unsupported_terms):
        return {"intent": "unsupported", "status": "error", "error": "Specify a supported company symbol for a financial report.", "execution_log": _record(state, "classify_intent", "unsupported")}
    if state.get("symbol"):
        intent = "company_research"
    else:
        intent = "unsupported"
        return {"intent": intent, "status": "error", "error": "Specify a supported company symbol for a financial report.", "execution_log": _record(state, "classify_intent", intent)}
    return {"intent": intent, "execution_log": _record(state, "classify_intent", intent)}


def retrieve_company(state: ResearchState) -> ResearchState:
    try:
        symbol = state.get("symbol", "")
        fixture = (json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
                   if symbol == "DEMO" else load_company(symbol))
    except (OSError, ValueError, KeyError):
        return {"status": "error", "error": "The financial fixture is unavailable or invalid.", "execution_log": _record(state, "retrieve_company", "fixture_error")}
    if not fixture or state.get("symbol") != fixture.get("symbol"):
        return {"status": "error", "error": "Company unavailable in fixture data.", "execution_log": _record(state, "retrieve_company", "not_found")}
    periods = fixture.get("periods", [])
    selected_year = state.get("financial_year")
    if selected_year is None and periods:
        selected_year = periods[-1]["year"]
    index = next((i for i, period in enumerate(periods) if period["year"] == selected_year), -1)
    if index < (0 if fixture.get("synthetic") is False else 1):
        return {"status": "error", "error": "Financial year unavailable in fixture data.", "execution_log": _record(state, "retrieve_company", "year_not_found")}
    selected = periods[max(0, index - 2):index + 1]
    if fixture.get("synthetic") is False and not all(
        type(selected[-1].get(key)) in (int, float) for key in ("revenue", "profit")
    ):
        return {"status": "error", "error": "Verified income and profit are unavailable for the selected period."}
    data = {**fixture, "periods": selected}
    return {"company_data": data, "execution_log": _record(state, "retrieve_company", "fixture_match")}


def filing_metrics(periods):
    current = periods[-1]
    previous = periods[-2] if len(periods) > 1 else {}
    first = periods[0]

    def growth(a, b, key):
        left, right = a.get(key), b.get(key)
        return _percentage_change(left, right) if left not in (None, 0) and right is not None else None

    comparable = not current.get("comparisonBreak") and previous.get("year") == current["year"] - 1
    two_year = current["year"] - first["year"] == 2 and not any(p.get("comparisonBreak") for p in periods[1:])
    debt, equity = current.get("borrowings"), current.get("equity")
    return {
        "revenueGrowth": growth(previous, current, "revenue") if comparable else None,
        "profitGrowth": growth(previous, current, "profit") if comparable else None,
        "profitMargin": current["profit"] * 100 / current["revenue"] if current["revenue"] else None,
        "debtToEquity": debt / equity if debt is not None and equity else None,
        "revenueTwoYear": growth(first, current, "revenue") if two_year else None,
        "profitTwoYear": growth(first, current, "profit") if two_year else None,
    }


def calculate_metrics(state: ResearchState) -> ResearchState:
    data = state.get("company_data", {})
    periods = data.get("periods", [])
    if data.get("synthetic") is False and periods:
        metrics = filing_metrics(periods)
        report = {**data, "years": [period["year"] for period in periods], "metrics": metrics}
        return {"report": report, "execution_log": _record(state, "calculate_metrics", "completed")}
    if len(periods) not in (2, 3):
        return {"status": "error", "error": "Two financial periods are required for this calculation.", "execution_log": _record(state, "calculate_metrics", "missing_periods")}
    previous, current = periods[-2:]
    try:
        revenue_growth = _percentage_change(previous["revenue"], current["revenue"])
        profit_growth = _percentage_change(previous["profit"], current["profit"])
        profit_margin = (current["profit"] * 100 / current["revenue"]) if current["revenue"] else None
        debt_change = current["debt"] - previous["debt"]
        debt_change_percent = _percentage_change(previous["debt"], current["debt"])
        debt_to_equity = current["debt"] / current["equity"] if current["equity"] else None
        metrics = {
            "revenueGrowth": revenue_growth,
            "profitGrowth": profit_growth,
            "profitMargin": profit_margin,
            "debtChange": debt_change,
            "debtChangePercent": debt_change_percent,
            "debtToEquity": debt_to_equity,
        }
        if any(value is not None and (not isinstance(value, (int, float)) or not math.isfinite(value)) for value in metrics.values()):
            raise ValueError("Metric output is not numeric")
    except (KeyError, TypeError, ZeroDivisionError, ValueError):
        return {"status": "error", "error": "Financial data is incomplete or malformed; calculations were stopped.", "execution_log": _record(state, "calculate_metrics", "invalid_data")}
    report = {**data, "years": [period["year"] for period in periods], "metrics": metrics}
    return {"report": report, "execution_log": _record(state, "calculate_metrics", "completed")}


def verify_report(state: ResearchState) -> ResearchState:
    report = state.get("report", {})
    periods = report.get("periods", [])
    metrics = report.get("metrics", {})
    findings: list[str] = []
    if report.get("synthetic") is False:
        if (
            report.get("reportingBasis") != "consolidated"
            or periods != state.get("company_data", {}).get("periods")
            or not periods
            or metrics != filing_metrics(periods)
        ):
            return {"status": "error", "findings": ["Filing facts or calculations do not match."],
                    "error": "Verification blocked the report.",
                    "execution_log": _record(state, "verify_report", "blocked")}
        return {"status": "success", "findings": [], "execution_log": _record(state, "verify_report", "passed")}
    if len(periods) not in (2, 3) or not all(isinstance(p.get(k), (int, float)) and math.isfinite(p[k]) for p in periods for k in ("revenue", "profit", "debt", "equity")):
        findings.append("Expected two or three complete numeric financial periods.")
    if report.get("source") != "Synthetic fixture: companyFinancialData.json":
        findings.append("Source is not identified as the synthetic sample fixture.")
    if not findings:
        previous, current = periods[-2:]
        expected = {
            "revenueGrowth": _percentage_change(previous["revenue"], current["revenue"]),
            "profitGrowth": _percentage_change(previous["profit"], current["profit"]),
            "profitMargin": current["profit"] * 100 / current["revenue"] if current["revenue"] else None,
            "debtChange": current["debt"] - previous["debt"],
            "debtChangePercent": _percentage_change(previous["debt"], current["debt"]),
            "debtToEquity": current["debt"] / current["equity"] if current["equity"] else None,
        }
        for key, value in expected.items():
            actual = metrics.get(key)
            if value is None:
                if actual is not None:
                    findings.append(f"Calculation mismatch: {key}")
            elif not isinstance(actual, (int, float)) or not math.isfinite(actual) or abs(actual - value) > 1e-9 * max(1, abs(value)):
                findings.append(f"Calculation mismatch: {key}")
    if findings:
        return {"status": "error", "findings": findings, "error": "Verification blocked the report.", "execution_log": _record(state, "verify_report", "blocked")}
    return {"status": "success", "findings": [], "execution_log": _record(state, "verify_report", "passed")}

def load_report_evidence(state: ResearchState) -> ResearchState:
    report = state["report"]
    if report.get("synthetic") is False:
        evidence = evidence_for(report)
        return {"evidence": evidence,
                "execution_log": _record(state, "load_report_evidence", f"loaded_{len(evidence)}_items")}
    pack = json.loads(EVIDENCE_PATH.read_text(encoding="utf-8"))

    if pack["company_symbol"] != report["symbol"]:
        return {"evidence": []}

    # Use the same two years as the year-over-year calculation.
    comparison_years = {
        period["year"] for period in report["periods"][-2:]
    }

    evidence = [
        {**item, "company_id": pack["company_symbol"]}
        for item in pack["evidence"]
        if "financial_year" not in item
        or item["financial_year"] in comparison_years
    ]

    return {
        "evidence": evidence,
        "execution_log": _record(
            state, "load_report_evidence", f"loaded_{len(evidence)}_items"
        ),
    }

def draft_report(state: ResearchState) -> ResearchState:
    if os.getenv("MAKESENSE_AI_DRAFT") != "1":
        return {}

    report = state["report"]
    evidence = state.get("evidence", [])
    required_years = {report["periods"][-1]["year"]}
    if report.get("synthetic") is not False or any(
        report["metrics"].get(metric) is not None for metric in ("revenueGrowth", "profitGrowth")
    ):
        required_years.update(period["year"] for period in report["periods"][-2:])
    available_years = {item.get("financial_year") for item in evidence}

    if not required_years.issubset(available_years):
        return {
            "status": "error",
            "error": "Evidence is missing for one or both comparison years.",
        }

    review = state.get("review", {})
    revision = None
    if review.get("verdict") == "revise":
        revision = {
            "previous_draft": state["draft"],
            "issues": review["issues"],
        }

    try:
        from llm_writer import write_draft

        metrics = {
            **report["metrics"],
            "incomeDefinition": report.get("incomeLabel", "Revenue"),
            "profitDefinition": report.get("profitLabel", "Net profit"),
        }
        draft = write_draft(evidence, metrics, revision=revision)
    except Exception:
        return {
            "status": "error",
            "error": "The AI Writer could not produce a usable draft.",
            "execution_log": _record(state, "draft_report", "provider_error"),
        }

    return {
        "draft": draft,
        "revision_count": state.get("revision_count", 0)
        + int(revision is not None),
        "execution_log": _record(
            state, "draft_report",
            "revised" if revision is not None else "completed",
        ),
    }


def review_report(state: ResearchState) -> ResearchState:
    draft = state.get("draft")
    if state.get("status") != "success" or not draft:
        return {}

    issues = validate_draft(draft, state["report"], state.get("evidence", []))
    if issues:
        update = {
            "review": {"verdict": "revise", "issues": issues},
            "execution_log": _record(state, "review_report", "local_claim_check_rejected"),
        }
        if state.get("revision_count", 0) >= 1:
            update.update(
                status="error",
                error="The draft still needs revision after one attempt.",
                findings=issues,
            )
        return update

    try:
        from llm_reviewer import review_draft

        review = review_draft(
            draft, state["evidence"], state["report"]["metrics"]
        )
        if (
            not isinstance(review, dict)
            or review.get("verdict") not in ("pass", "revise")
            or not isinstance(review.get("issues"), list)
            or len(review["issues"]) > 5
            or any(not isinstance(issue, str) or not issue.strip() or len(issue) > 180 for issue in review["issues"])
            or (review["verdict"] == "pass" and review["issues"])
            or (review["verdict"] == "revise" and not review["issues"])
        ):
            raise ValueError("Malformed review response")
    except Exception:
        return {
            "status": "error",
            "error": "The AI Reviewer could not check the draft.",
            "execution_log": _record(state, "review_report", "provider_error"),
        }

    update = {
        "review": review,
        "execution_log": _record(state, "review_report", review["verdict"]),
    }

    if review["verdict"] == "pass":
        update["report"] = {
            **state["report"],
            "aiNarrative": {
                "takeaway": draft["takeaway"],
                "evidenceIds": draft["evidence_ids"],
                "citations": [
                    {
                        "id": item["id"],
                        "metric": (
                            item["id"].rsplit(":", 1)[-1]
                            if ":" in item["id"]
                            else ", ".join(item.get("facts", {}).keys()) or item.get("locator", "source")
                        ),
                        "financialYear": item.get("financial_year"),
                        "sourceUrl": item.get("source_url"),
                        "locator": item.get("locator"),
                    }
                    for item in state["evidence"]
                    if item.get("id") in draft["evidence_ids"]
                ],
            },
        }

    if review["verdict"] == "revise" and state.get("revision_count", 0) >= 1:
        update.update(
            status="error",
            error="The draft still needs revision after one attempt.",
            findings=review["issues"],
        )

    return update



def route_after_validation(state: ResearchState) -> Literal["classify_intent", "terminal"]:
    return "terminal" if state.get("status") == "error" else "classify_intent"


def route_after_intent(state: ResearchState) -> Literal["retrieve_company", "terminal"]:
    return "retrieve_company" if state.get("intent") == "company_research" else "terminal"


def route_after_retrieval(state: ResearchState) -> Literal["calculate_metrics", "terminal"]:
    return "calculate_metrics" if state.get("company_data") else "terminal"


def route_after_calculation(state: ResearchState) -> Literal["verify_report", "terminal"]:
    return "verify_report" if state.get("report") else "terminal"


def build_graph():
    graph = StateGraph(ResearchState)
    graph.add_node("validate_input", validate_input)
    graph.add_node("classify_intent", classify_intent)
    graph.add_node("retrieve_company", retrieve_company)
    graph.add_node("calculate_metrics", calculate_metrics)
    graph.add_node("verify_report", verify_report)
    graph.add_node("load_report_evidence", load_report_evidence)
    graph.add_node("draft_report", draft_report)
    graph.add_edge(START, "validate_input")
    graph.add_node("review_report", review_report)
    graph.add_conditional_edges("validate_input", route_after_validation)
    graph.add_conditional_edges("classify_intent", route_after_intent)
    graph.add_conditional_edges("retrieve_company", route_after_retrieval)
    graph.add_conditional_edges("calculate_metrics", route_after_calculation)
    graph.add_conditional_edges(
    "verify_report",
    lambda state: "load_report_evidence"
    if state.get("status") == "success"
    else "terminal",
    {
        "load_report_evidence": "load_report_evidence",
        "terminal": "terminal",
    },
)
    graph.add_edge("draft_report", "review_report")
    graph.add_conditional_edges(
        "review_report",
        lambda state: "revise"
        if (
            state.get("status") == "success"
            and state.get("review", {}).get("verdict") == "revise"
            and state.get("revision_count", 0) == 0
        )
        else "finish",
        {"revise": "draft_report", "finish": END},
    )
    graph.add_node("terminal", lambda _state: {})
    graph.add_edge("load_report_evidence", "draft_report")
    return graph.compile()


def run_research(symbol: str = "", query: str = "", financial_year: int | None = None) -> ResearchState:
    return build_graph().invoke({"symbol": symbol, "query": query, "financial_year": financial_year}, config={"recursion_limit": 20})
