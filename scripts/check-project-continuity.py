"""Check that the handoff retains the controlling specification and a status for each clause."""
import hashlib
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
files = ("ATLAS_MASTER_DIRECTIVE.md", "AGENTS.md", "EXECUTION_ROADMAP.md", "REQUIREMENTS_MATRIX.md",
         "DATA_COVERAGE_REPORT.json", "DATA_DISPLAY_MAPPING.json", "RESEARCH_BACKLOG.md", "VALIDATION_REPORT.md")
for path in files:
    if not (ROOT / path).is_file():
        raise SystemExit("Missing project continuity resource: " + path)
master = (ROOT / files[0]).read_bytes()
if hashlib.sha256(master).hexdigest() != "2c0ca73e6fdc544d69fe8a7cb02ad442de5491303cfde3db616669e1562a22b5":
    raise SystemExit("Review changes to the governing directive and update its approved fingerprint and matrix.")
matrix = (ROOT / "REQUIREMENTS_MATRIX.md").read_text()
tracked = re.findall(r"^\| \[L(\d+)\]\(ATLAS_MASTER_DIRECTIVE.md#L\1\) \| .+ \| .+ \|$", matrix, re.M)
required = []
in_scope = False
for number, line in enumerate(master.decode().splitlines(), 1):
    line = line.strip()
    if re.match(r"## \d+\.", line):
        in_scope = True
        continue
    if (not in_scope or not line or line == "---" or line.startswith("# PART ") or
        (line.startswith("|") and ("---" in line or line.startswith(("| Requirement |", "| Acquired intelligence |"))))):
        continue
    required.append(str(number))
if tracked != required:
    raise SystemExit("The requirements matrix is missing, duplicating or reordering directive clauses.")
print(f"Checked {len(files)} continuity resources and {len(tracked)} directive clause references.")
