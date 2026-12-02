from __future__ import annotations

import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "MakeSENSE-Equity-AI.zip"
EXCLUDED_DIRS = {".git", "node_modules", "dist", "build", ".venv", "venv", "__pycache__", ".pytest_cache", ".vite", "coverage"}
EXCLUDED_FILES = {".DS_Store", ".env", ARCHIVE.name}
REQUIRED = {
    "README.md",
    "server/langgraph/graph.py",
    "server/langgraph/cli.py",
    "server/tests/test_graph.py",
    "server/tests/api.test.js",
    "server/evaluation/test_dataset.json",
    "server/evaluation/evaluation_results.json",
    "server/evaluation/evaluation_summary.md",
    "documentation/architecture_diagram.mmd",
    "documentation/workflow_diagram.mmd",
    "documentation/project_report.pdf",
    "demo/demo_script.md",
    "client/public/images/head_office.jpg",
    "client/src/researchApi.js",
    "client/src/researchApi.test.js",
    "client/src/researchService.test.js",
    "client/vite.config.js",
}


def should_include(path: Path) -> bool:
    relative = path.relative_to(ROOT)
    if any(part in EXCLUDED_DIRS for part in relative.parts):
        return False
    if path.name in EXCLUDED_FILES or path.name.startswith(".env."):
        return False
    return path.is_file()


def main() -> None:
    files = sorted(path for path in ROOT.rglob("*") if should_include(path))
    included = {path.relative_to(ROOT).as_posix() for path in files}
    missing = REQUIRED - included
    if missing:
        raise SystemExit(f"Missing required submission files: {sorted(missing)}")

    with zipfile.ZipFile(ARCHIVE, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in files:
            relative = path.relative_to(ROOT).as_posix()
            archive.write(path, f"MakeSENSE-Equity-AI/{relative}")

    with zipfile.ZipFile(ARCHIVE) as archive:
        bad = archive.testzip()
        names = set(archive.namelist())
        prefixed = {f"MakeSENSE-Equity-AI/{item}" for item in REQUIRED}
        if bad or not prefixed.issubset(names):
            raise SystemExit(f"Archive verification failed: {bad or sorted(prefixed - names)}")
        if any(any(f"/{excluded}/" in f"/{name}" for excluded in EXCLUDED_DIRS) for name in names):
            raise SystemExit("Archive unexpectedly contains a dependency/cache/build directory")
        if any(name.endswith("/.env") or "/.env." in name for name in names):
            raise SystemExit("Archive unexpectedly contains an environment file")
        with tempfile.TemporaryDirectory(prefix="makesense-zip-check-") as directory:
            archive.extractall(directory)
            extracted_pdf = Path(directory) / "MakeSENSE-Equity-AI/documentation/project_report.pdf"
            if not extracted_pdf.is_file() or extracted_pdf.stat().st_size == 0:
                raise SystemExit("Extracted report PDF is missing")
    print(f"Verified {ARCHIVE} ({len(files)} files, {ARCHIVE.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
