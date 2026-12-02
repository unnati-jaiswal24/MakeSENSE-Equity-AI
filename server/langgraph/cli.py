"""Small JSON-in/JSON-out adapter used by the existing Express API."""

import json
import sys

from graph import run_research


def main() -> int:
    try:
        payload = json.load(sys.stdin)
        if not isinstance(payload, dict):
            raise ValueError("Request must be a JSON object.")
        state = run_research(payload.get("symbol", ""), payload.get("query", ""), payload.get("financialYear"))
        print(json.dumps(state, separators=(",", ":")))
        return 0
    except Exception as error:  # Never leak a traceback or environment details over the API.
        print(json.dumps({"status": "error", "error": "Research workflow could not complete."}))
        print(f"Research workflow failed: {type(error).__name__}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
