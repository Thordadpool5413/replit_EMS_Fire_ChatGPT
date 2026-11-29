"""Validate the complete governing specification and permanent requirement IDs."""
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
required_files = ("MASTER_DEVELOPMENT_DIRECTIVE.md", "AGENTS.md", "EXECUTION_ROADMAP.md",
                  "REQUIREMENTS_MATRIX.md", "DATA_COVERAGE_REPORT.json", "DATA_DISPLAY_MAPPING.json",
                  "RESEARCH_BACKLOG.md", "VALIDATION_REPORT.md", "SOURCE_REGISTRY.json",
                  "ARCHITECTURE_MAP.md", "DEPLOYMENT_RUNBOOK.md", "CHANGELOG.md")
for name in required_files:
    if not (ROOT / name).is_file():
        raise SystemExit("Missing continuity resource: " + name)
for name, digest in json.loads((ROOT / "docs/development-directive-fingerprints.json").read_text()).items():
    if hashlib.sha256((ROOT / name).read_bytes()).hexdigest() != digest:
        raise SystemExit("Governing or historical text changed: explicitly review and approve its fingerprint: " + name)
master = (ROOT / "MASTER_DEVELOPMENT_DIRECTIVE.md").read_text()
headings = []
for n, title in re.findall(r"(?<=\n\n)(\d+)\. ([^\n]+)(?=\n\n)", master.split("Mandatory Interpretation & Execution Instructions")[0]):
    if int(n) == len(headings) + 1:
        headings.append((n, title))
assert [int(n) for n, _ in headings] == list(range(1, 72)), "Missing directive requirements"
assert "Mandatory Interpretation & Execution Instructions" in master
matrix = (ROOT / "REQUIREMENTS_MATRIX.md").read_text()
rows = re.findall(r"^\| ([A-Z]+-(\d{3})) / (\d+)\. (.*?) \| ([^|]+) \| (.*?) \| (.*?) \|$", matrix, re.M)
assert len(rows) == 71, "Exactly 71 permanent requirement dispositions are required"
assert len({row[0] for row in rows}) == 71, "Duplicate requirement IDs"
allowed = {"Not started", "In progress", "Implemented", "Integration pending", "Verification pending",
           "Verified within stated scope", "Production pending", "Blocked by source", "Blocked by access",
           "Requires user authorization", "Not applicable"}
for row, (number, title) in zip(rows, headings):
    identity, suffix, original, heading, status, evidence, acceptance = row
    assert int(suffix) == int(original) == int(number) and heading == title, identity
    assert status.strip() in allowed and evidence.strip() and "Acceptance:" in acceptance, identity
print(f"Checked {len(required_files)} resources, full specification pins and all 71 stable requirement IDs.")
