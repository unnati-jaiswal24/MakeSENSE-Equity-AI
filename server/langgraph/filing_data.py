"""Load consolidated filing records and construct matching report evidence."""
import json
import math
from pathlib import Path

CATALOG_PATH = Path(__file__).resolve().parents[1] / "fixtures" / "filingFinancialData.json"
SCALES = {"crore": 1, "million": 10, "thousand": 10000, "percent": 1}


def load_company(symbol):
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    company = catalog.get(symbol)
    if not company:
        return None
    periods = []
    for period in company["periods"]:
        values = {}
        for name, fact in period["facts"].items():
            original = fact.get("value")
            if original is None:
                if not fact.get("missingReason"):
                    raise ValueError("Missing financial value needs a reason")
                values[name] = None
                continue
            if (
                fact.get("companyId") != symbol
                or fact.get("fiscalYearEnd") != period["fiscalYearEnd"]
                or fact.get("reportingBasis") != "consolidated"
                or fact.get("currency") != "INR"
                or type(original) not in (int, float) or not math.isfinite(original)
                or not fact["sourceUrl"].startswith("https://")
                or not fact["locator"] or not fact["label"]
            ):
                raise ValueError("Invalid filing value or provenance")
            normalized = round(original / SCALES[fact["originalUnit"]], 6)
            if normalized != fact.get("normalizedValue"):
                raise ValueError("Filing amount does not match its normalized value")
            values[name] = normalized
        periods.append({**period, **values})
    return {
        **company, "symbol": symbol, "synthetic": False, "currency": "INR",
        "unit": "crore", "reportingBasis": "consolidated", "periods": periods,
    }


def evidence_for(report):
    return [
        {
            "id": f'{report["symbol"]}:{period["year"]}:{metric}',
            "company_id": report["symbol"],
            "financial_year": period["year"],
            "fiscal_year_end": period["fiscalYearEnd"],
            "reporting_basis": report["reportingBasis"],
            "metric": fact["label"],
            "value": period[metric],
            "unit": "percent" if fact["originalUnit"] == "percent" else "INR crore",
            "source_url": fact["sourceUrl"],
            "locator": fact["locator"],
            "comparability_note": period.get("comparabilityNote"),
            "comparison_break": period.get("comparisonBreak", False),
        }
        for period in report["periods"]
        for metric, fact in period["facts"].items()
        if period[metric] is not None
    ]
