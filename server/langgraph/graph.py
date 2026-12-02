from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any, Literal, TypedDict

from langgraph.graph import END, START, StateGraph

FIXTURE_PATH = Path(__file__).resolve().parents[1] / "fixtures" / "companyFinancialData.json"


class ResearchState(TypedDict, total=False):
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
        return {"intent": "unsupported", "status": "error", "error": "This demo supports a checked company report for its synthetic DEMO fixture only.", "execution_log": _record(state, "classify_intent", "unsupported")}
    if state.get("symbol"):
        intent = "company_research"
    else:
        intent = "unsupported"
        return {"intent": intent, "status": "error", "error": "This demo supports a checked company report for its synthetic DEMO fixture only.", "execution_log": _record(state, "classify_intent", intent)}
    return {"intent": intent, "execution_log": _record(state, "classify_intent", intent)}


def retrieve_company(state: ResearchState) -> ResearchState:
    try:
        fixture = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"status": "error", "error": "The local demo fixture is unavailable or invalid.", "execution_log": _record(state, "retrieve_company", "fixture_error")}
    if state.get("symbol") != fixture.get("symbol"):
        return {"status": "error", "error": "Company unavailable in fixture data.", "execution_log": _record(state, "retrieve_company", "not_found")}
    periods = fixture.get("periods", [])
    selected_year = state.get("financial_year")
    if selected_year is None and periods:
        selected_year = periods[-1]["year"]
    index = next((i for i, period in enumerate(periods) if period["year"] == selected_year), -1)
    if index < 1:
        return {"status": "error", "error": "Financial year unavailable in fixture data.", "execution_log": _record(state, "retrieve_company", "year_not_found")}
    data = {**fixture, "periods": periods[max(0, index - 2):index + 1]}
    return {"company_data": data, "execution_log": _record(state, "retrieve_company", "fixture_match")}


def calculate_metrics(state: ResearchState) -> ResearchState:
    data = state.get("company_data", {})
    periods = data.get("periods", [])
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
    if len(periods) not in (2, 3) or not all(isinstance(p.get(k), (int, float)) and math.isfinite(p[k]) for p in periods for k in ("revenue", "profit", "debt", "equity")):
        findings.append("Expected two or three complete numeric financial periods.")
    if report.get("source") != "Synthetic fixture: companyFinancialData.json":
        findings.append("Source is not identified as the synthetic demo fixture.")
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
    graph.add_edge(START, "validate_input")
    graph.add_conditional_edges("validate_input", route_after_validation)
    graph.add_conditional_edges("classify_intent", route_after_intent)
    graph.add_conditional_edges("retrieve_company", route_after_retrieval)
    graph.add_conditional_edges("calculate_metrics", route_after_calculation)
    graph.add_edge("verify_report", END)
    graph.add_node("terminal", lambda _state: {})
    graph.add_edge("terminal", END)
    return graph.compile()


def run_research(symbol: str = "", query: str = "", financial_year: int | None = None) -> ResearchState:
    return build_graph().invoke({"symbol": symbol, "query": query, "financial_year": financial_year}, config={"recursion_limit": 20})
