"""One-time, additive adoption of the authorized specification; never overwrites later dispositions."""
from pathlib import Path
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
def main():
    destination = ROOT / "MASTER_DEVELOPMENT_DIRECTIVE.md"
    if destination.exists():
        raise SystemExit("Already adopted. Edit dispositions explicitly; do not regenerate over reviewed work.")
    source = ROOT / "attached_assets/Pasted-MASTER-DEVELOPMENT-EXECUTION-DIRECTIVE-Replit-Agent-Nat_1795931972664.txt"
    interpretation = ROOT / "attached_assets/Pasted-Mandatory-Interpretation-Execution-Instructions-Treat-t_1795932019352.txt"
    text = source.read_text()
    headings = []
    for n, title in re.findall(r"(?<=\n\n)(\d+)\. ([^\n]+)(?=\n\n)", text):
        if int(n) == len(headings) + 1:
            headings.append((n, title))
    assert [int(n) for n, _ in headings] == list(range(1, 72))
    archive = ROOT / "docs/history"
    archive.mkdir(parents=True, exist_ok=True)
    for name in ["ATLAS_MASTER_DIRECTIVE.md", "REQUIREMENTS_MATRIX.md", "EXECUTION_ROADMAP.md", "VALIDATION_REPORT.md"]:
        (archive / ("pre-development-" + name)).write_bytes((ROOT / name).read_bytes())
    # Keep an explicit redirect so old links resolve without leaving two governing specifications.
    (ROOT / "ATLAS_MASTER_DIRECTIVE.md").write_text(
        "# Historical directive reference\n\nSuperseded by [MASTER_DEVELOPMENT_DIRECTIVE.md](MASTER_DEVELOPMENT_DIRECTIVE.md).\n\n"
        "Original text: [historical specification](docs/history/pre-development-ATLAS_MASTER_DIRECTIVE.md).\n"
        "Historical line-level dispositions: [archived matrix](docs/history/pre-development-REQUIREMENTS_MATRIX.md).\n"
        "The archived documents record prior work; they do not override the current directive.\n")
    destination.write_text(text + "\n\n---\n\n" + interpretation.read_text())
    groups = [(1, 2, "PURPOSE"), (3, 6, "CONTINUITY"), (7, 8, "INTEGRITY"), (9, 10, "SCOPE"),
              (11, 13, "IDENTITY"), (14, 16, "EVIDENCE"), (17, 21, "ACQUISITION"),
              (22, 24, "EQUIPMENT"), (25, 25, "FINANCE"), (26, 26, "PEOPLE"),
              (27, 28, "OPERATIONS"), (29, 30, "CLINICAL"), (31, 31, "CLAIMS"),
              (32, 32, "COMMERCIAL"), (33, 34, "GEO"), (35, 45, "DISPLAY"),
              (46, 48, "QUALITY"), (49, 50, "INTEGRITY"), (51, 52, "DESIGN"),
              (53, 56, "SECURITY"), (57, 59, "COVERAGE"), (60, 63, "VALIDATION"),
              (64, 66, "EXECUTION"), (67, 68, "RELEASE"), (69, 71, "REPORTING")]
    evidence = {
        "CONTINUITY": "AGENTS.md; EXECUTION_ROADMAP.md; scripts/check-project-continuity.py",
        "INTEGRITY": "src/services/reconcileProviderEvidence.ts; associated tests; build/assembleProviders.ts",
        "IDENTITY": "src/services/departmentIdentity.ts; src/services/departmentIdentity.test.ts",
        "EVIDENCE": "src/data/providerProfileEvidence.ts; src/services/reconcileProviderEvidence.ts",
        "ACQUISITION": "research/provider-evidence-source-inventory.json; SOURCE_REGISTRY.json; research/sources",
        "EQUIPMENT": "src/data/procurementEvidenceCycle.ts; src/components/profile/ProviderEquipmentFunding.tsx",
        "DISPLAY": "DATA_DISPLAY_MAPPING.json; src/services/departmentBrief.ts; public and saved profile components",
        "GEO": "src/services/departmentIdentity.ts; DATA_COVERAGE_REPORT.json",
        "COVERAGE": "scripts/report-project-coverage.py; DATA_COVERAGE_REPORT.json",
        "VALIDATION": "VALIDATION_REPORT.md; scripts/test-ems-unit.mjs; scripts/check-profile-redesign.mjs",
        "RELEASE": "DEPLOYMENT_RUNBOOK.md; VALIDATION_REPORT.md",
    }
    matrix = ["# Requirements matrix", "",
              "Each stable ID ends with the original numbered requirement (001–071). IDs do not depend on line numbers.",
              "Existing evidence is an implementation pointer, not a declaration that every subclause is verified.",
              "Source-code paths abbreviated below are relative to artifacts/ems-territory-intelligence.",
              "Historical crosswalk: docs/history/pre-development-REQUIREMENTS_MATRIX.md retains every old L-number and clause; "
              "docs/history/pre-development-ATLAS_MASTER_DIRECTIVE.md preserves its original line targets. "
              "The old 68-section document is not numerically equivalent to this 71-requirement directive.", "",
              "| ID / original requirement | Status | Existing evidence / remaining gap | Measurable acceptance / verification |",
              "|---|---|---|---|"]
    for number, title in headings:
        n = int(number)
        group = next(g for a, b, g in groups if a <= n <= b)
        start = re.search(r"^" + number + r"\. ", text, re.M).start()
        next_start = text.find("\n\n" + str(n + 1) + ". ", start + 1) if n < 71 else -1
        clause = text[start:next_start] if next_start >= 0 else text[start:]
        criteria = " ".join(clause.split())[:550].replace("|", "/")
        pointer = evidence.get(group, "ARCHITECTURE_MAP.md; RESEARCH_BACKLOG.md — complete clause-level audit remains open")
        status = "In progress" if group in evidence or group in ("DESIGN", "SECURITY") else "Not started"
        if n in (67, 68):
            status = "Production pending" if n == 68 else "Integration pending"
        matrix.append(f"| {group}-{n:03d} / {n}. {title} | {status} | {pointer} | "
                      f"Acceptance: satisfy the complete numbered clause and its subclauses in MASTER_DEVELOPMENT_DIRECTIVE.md; "
                      f"scope: {criteria}. Record source-to-display proof in VALIDATION_REPORT.md; untested obligations remain open. |")
    (ROOT / "REQUIREMENTS_MATRIX.md").write_text("\n".join(matrix) + "\n")
    pins = {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest()
            for name in ["MASTER_DEVELOPMENT_DIRECTIVE.md",
                         "docs/history/pre-development-ATLAS_MASTER_DIRECTIVE.md",
                         "docs/history/pre-development-REQUIREMENTS_MATRIX.md"]}
    (ROOT / "docs/development-directive-fingerprints.json").write_text(json.dumps(pins, indent=2) + "\n")
    baseline = json.loads((ROOT / "DATA_COVERAGE_REPORT.json").read_text())
    baseline["snapshot"] = "2026-11-29; upstream ba71647 report before this cycle's build; not a production measurement"
    (ROOT / "reports/evidence-cycle-baseline.json").write_text(json.dumps({
        "snapshot": baseline["snapshot"], "geography": baseline["geography"],
        "national": baseline["national"], "population": baseline["population"]
    }, indent=2) + "\n")
    print("Adopted full directive, interpretation, 71 stable IDs, historical crosswalk and pre-cycle baseline")

if __name__ == "__main__":
    main()
