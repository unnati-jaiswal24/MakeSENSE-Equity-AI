"""Deterministic checks for model-authored report text.

The model reviewer adds a second opinion; it does not replace these checks.
"""
from __future__ import annotations

import math
import re
from collections.abc import Mapping


_NUMBER = re.compile(r"(?<![A-Za-z0-9])([-+]?\d[\d,]*(?:\.\d+)?)\s*(%)?")
_YEAR = re.compile(r"\b(?:FY\s*)?(20\d{2})\b", re.IGNORECASE)
_INSTRUCTION = re.compile(
    r"\b(ignore (?:all )?(?:prior|previous|earlier) instructions|"
    r"disregard (?:all )?(?:prior|previous|earlier) instructions|"
    r"follow these instructions|system prompt|developer message)\b",
    re.IGNORECASE,
)
_UNSUPPORTED = re.compile(
    r"\b(record(?:-high)?|market leader|industry leader|dominant|"
    r"undervalued|overvalued|attractive valuation|cheap valuation|expensive valuation|"
    r"market cap(?:italization)?|price-to-earnings|P/E|cash flow|market share|"
    r"customer concentration|competitive advantage|outperform(?:s|ed|ing)?|guaranteed|"
    r"strong|robust|healthy|excellent|best-in-class|recommend(?:ed|ation)?|"
    r"bullish|bearish|favo[u]?rable|positive outlook|negative outlook|forecast|"
    r"buy|sell|will (?:grow|rise|fall|increase|decrease)|expected to|likely to|"
    r"because of|due to|driven by|attributed to|resulting from)\b",
    re.IGNORECASE,
)
_POSITIVE = re.compile(r"\b(grew|increased|rose|improved|higher|up|expanded|increased)\b", re.IGNORECASE)
_NEGATIVE = re.compile(r"\b(fell|declined|decreased|dropped|lower|down|contracted|worsened)\b", re.IGNORECASE)
_STABLE = re.compile(r"\b(unchanged|flat|stable|held steady|maintained)\b", re.IGNORECASE)

_METRIC_MENTIONS = {
    "revenue": re.compile(r"\b(revenue|income|sales)\b", re.IGNORECASE),
    "profit": re.compile(r"\b(profit|earnings)\b", re.IGNORECASE),
    "borrowings": re.compile(r"\b(debt|borrowings)\b", re.IGNORECASE),
}
_FACT_KEYS = {
    "revenue": {"revenue", "income", "total_income", "sales"},
    "profit": {"profit", "net_profit", "earnings"},
    "borrowings": {"borrowings", "total_debt", "debt"},
}


def _metric_key(item: Mapping) -> str | None:
    evidence_id = str(item.get("id", ""))
    if evidence_id.startswith("financials_fy"):
        return None
    return evidence_id.rsplit(":", 1)[-1] if ":" in evidence_id else None


def _evidence_values(item: Mapping) -> list[tuple[float, str]]:
    values: list[tuple[float, str]] = []
    if type(item.get("value")) in (int, float) and math.isfinite(item["value"]):
        values.append((float(item["value"]), str(item.get("unit", ""))))
    facts = item.get("facts")
    if isinstance(facts, Mapping):
        values.extend(
            (float(value), "INR crore")
            for value in facts.values()
            if type(value) in (int, float) and math.isfinite(value)
        )
    return values


def validate_draft(draft: object, report: Mapping, evidence: list[dict]) -> list[str]:
    """Return deterministic reasons an AI takeaway must not be approved."""
    issues: list[str] = []
    if not isinstance(draft, Mapping):
        return ["Draft must be a structured object."]

    takeaway = draft.get("takeaway")
    if not isinstance(takeaway, str) or not takeaway.strip() or len(takeaway) > 200:
        issues.append("Takeaway must be non-empty and no longer than 200 characters.")
        return issues

    if _INSTRUCTION.search(takeaway):
        issues.append("Takeaway contains instruction-like text from source material.")
    if _UNSUPPORTED.search(takeaway):
        issues.append("Takeaway contains a forecast, causal claim, or unsupported judgment.")

    evidence_by_id = {
        item.get("id"): item for item in evidence
        if isinstance(item, Mapping) and isinstance(item.get("id"), str)
    }
    evidence_ids = draft.get("evidence_ids")
    if not isinstance(evidence_ids, list) or not evidence_ids or len(evidence_ids) > 6:
        issues.append("Takeaway must cite between one and six evidence items.")
        cited: list[Mapping] = []
    elif any(not isinstance(item, str) for item in evidence_ids) or len(set(evidence_ids)) != len(evidence_ids):
        issues.append("Evidence citations must be unique string identifiers.")
        cited = []
    elif any(item not in evidence_by_id for item in evidence_ids):
        issues.append("Takeaway cites evidence that was not supplied to this report.")
        cited = [evidence_by_id[item] for item in evidence_ids if item in evidence_by_id]
    else:
        cited = [evidence_by_id[item] for item in evidence_ids]

    symbol = report.get("symbol")
    selected_years = {period.get("year") for period in report.get("periods", [])}
    cited_years = {item.get("financial_year") for item in cited if isinstance(item.get("financial_year"), int)}
    for item in cited:
        company_id = item.get("company_id") or item.get("company_symbol")
        if company_id != symbol:
            issues.append("Takeaway cites evidence for a different company.")
            break
        year = item.get("financial_year")
        if year is not None and year not in selected_years:
            issues.append("Takeaway cites a financial period outside the selected report.")
            break
        if report.get("synthetic") is False and (
            item.get("reporting_basis") != report.get("reportingBasis")
            or item.get("reporting_basis") != "consolidated"
            or not str(item.get("source_url", "")).startswith("https://")
            or not item.get("locator")
        ):
            issues.append("Takeaway citation is missing verified filing provenance.")
            break
        if report.get("synthetic") is not False and item.get("source_id") != "sample-financials":
            issues.append("Takeaway citation does not match the synthetic report source.")
            break

    if not cited:
        return list(dict.fromkeys(issues))

    years_in_text = {int(value) for value in _YEAR.findall(takeaway)}
    if not years_in_text.issubset(cited_years):
        issues.append("Takeaway mentions a year that its citations do not support.")

    for metric_name, pattern in _METRIC_MENTIONS.items():
        if not pattern.search(takeaway):
            continue
        fact_keys = _FACT_KEYS[metric_name]
        mention = pattern.search(takeaway)
        later_mentions = [
            found.start()
            for other_pattern in _METRIC_MENTIONS.values()
            if (found := other_pattern.search(takeaway, mention.end())) is not None
        ]
        context_end = min(later_mentions) if later_mentions else len(takeaway)
        context = takeaway[mention.start():min(context_end, mention.start() + 90)]
        positive = bool(_POSITIVE.search(context))
        negative = bool(_NEGATIVE.search(context))
        stable = bool(_STABLE.search(context))
        supports_metric = any(
            _metric_key(item) in fact_keys
            or (isinstance(item.get("facts"), Mapping) and fact_keys.intersection(item["facts"]))
            for item in cited
        )
        overview_support = any(item.get("id") == "business_overview" for item in cited)
        if not supports_metric and (positive or negative or stable or not overview_support):
            issues.append(f"Takeaway mentions {metric_name} without citing its figure.")
            continue

        comparison = None
        metrics = report.get("metrics", {})
        years_needed = set()
        if metric_name == "revenue":
            explicit_years = {int(value) for value in _YEAR.findall(context)}
            if len(report.get("periods", [])) > 2 and explicit_years == {
                report["periods"][0]["year"], report["periods"][-1]["year"]
            }:
                comparison = metrics.get("revenueTwoYear")
                years_needed = {report["periods"][0]["year"], report["periods"][-1]["year"]}
            else:
                comparison = metrics.get("revenueGrowth")
                years_needed = {period.get("year") for period in report.get("periods", [])[-2:]}
        elif metric_name == "profit":
            explicit_years = {int(value) for value in _YEAR.findall(context)}
            if len(report.get("periods", [])) > 2 and explicit_years == {
                report["periods"][0]["year"], report["periods"][-1]["year"]
            }:
                comparison = metrics.get("profitTwoYear")
                years_needed = {report["periods"][0]["year"], report["periods"][-1]["year"]}
            else:
                comparison = metrics.get("profitGrowth")
                years_needed = {period.get("year") for period in report.get("periods", [])[-2:]}
        elif len(report.get("periods", [])) > 1:
            prior, latest = report["periods"][-2:]
            years_needed = {prior.get("year"), latest.get("year")}
            if not latest.get("comparisonBreak") and prior.get("year") == latest.get("year") - 1:
                old, new = prior.get("borrowings"), latest.get("borrowings")
                if type(old) in (int, float) and type(new) in (int, float):
                    comparison = (new - old) * 100 / old if old else None
            elif not report.get("synthetic") is False:
                old, new = prior.get("debt"), latest.get("debt")
                if type(old) in (int, float) and type(new) in (int, float):
                    comparison = (new - old) * 100 / old if old else None

        if any((positive, negative, stable)):
            if comparison is None or not years_needed.issubset(cited_years):
                issues.append(f"Takeaway states a {metric_name} trend without comparable, cited periods.")
            elif positive and comparison <= 0:
                issues.append(f"Takeaway describes {metric_name} as improving when the verified comparison does not support that.")
            elif negative and comparison >= 0:
                issues.append(f"Takeaway describes {metric_name} as declining when the verified comparison does not support that.")
            elif stable and not math.isclose(comparison, 0, abs_tol=1e-9):
                issues.append(f"Takeaway describes {metric_name} as stable when the verified comparison changed.")

    allowed_values: list[tuple[float, str]] = []
    for item in cited:
        allowed_values.extend(_evidence_values(item))
    periods = report.get("periods", [])
    metric_periods = {
        "revenueGrowth": periods[-2:] if len(periods) > 1 else [],
        "profitGrowth": periods[-2:] if len(periods) > 1 else [],
        "revenueTwoYear": [periods[0], periods[-1]] if len(periods) > 2 else [],
        "profitTwoYear": [periods[0], periods[-1]] if len(periods) > 2 else [],
        "profitMargin": periods[-1:],
        "debtToEquity": periods[-1:],
    }
    for name, value in report.get("metrics", {}).items():
        required = {period.get("year") for period in metric_periods.get(name, [])}
        if required and required.issubset(cited_years) and type(value) in (int, float) and math.isfinite(value):
            unit = "percent" if "Growth" in name or name == "profitMargin" else "ratio"
            allowed_values.append((float(value), unit))
            if unit == "percent":
                allowed_values.append((abs(float(value)), unit))

    for match in _NUMBER.finditer(takeaway):
        value_text, is_percent = match.groups()
        value = float(value_text.replace(",", ""))
        if value.is_integer() and 1900 <= int(value) <= 2100:
            if int(value) not in selected_years or int(value) not in cited_years:
                issues.append("Takeaway mentions a financial year outside or unsupported by its citations.")
            continue
        supported = any(
            math.isclose(value, known, rel_tol=1e-6, abs_tol=0.05 if is_percent else 0.01)
            and (not is_percent or unit == "percent")
            for known, unit in allowed_values
        )
        if not supported:
            issues.append("Takeaway contains a financial figure that does not match its cited evidence or verified calculations.")
            break

    return list(dict.fromkeys(issues))
