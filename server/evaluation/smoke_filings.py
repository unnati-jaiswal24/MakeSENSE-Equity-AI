"""Offline smoke check for every catalogued company and financial year."""
from __future__ import annotations

import json
import os
from pathlib import Path

from server.langgraph.graph import run_research


CATALOG = Path(__file__).resolve().parents[1] / "fixtures" / "filingFinancialData.json"


def main() -> None:
    previous_ai_flag = os.environ.get("MAKESENSE_AI_DRAFT")
    os.environ["MAKESENSE_AI_DRAFT"] = "0"
    checks = []
    try:
        catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
        for symbol, company in catalog.items():
            for period in company["periods"]:
                year = period["year"]
                result = run_research(symbol, financial_year=year)
                report = result.get("report", {})
                same_company = all(item.get("company_id") == symbol for item in result.get("evidence", []))
                same_period = bool(report.get("periods")) and report["periods"][-1]["year"] == year
                verified = result.get("status") == "success" and result.get("execution_log", [])[-1]["node"] == "load_report_evidence"
                if not (verified and same_company and same_period and report.get("reportingBasis") == "consolidated"):
                    raise SystemExit(f"Smoke check failed: {symbol} FY{year}: {result.get('error', 'report mismatch')}")
                checks.append((symbol, year))
    finally:
        if previous_ai_flag is None:
            os.environ.pop("MAKESENSE_AI_DRAFT", None)
        else:
            os.environ["MAKESENSE_AI_DRAFT"] = previous_ai_flag
    print(f"Filing smoke check passed: {len(checks)} company-year pairs across {len(catalog)} companies.")


if __name__ == "__main__":
    main()
