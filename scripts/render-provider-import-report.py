"""Render the already-computed, read-only proposal; never read a database or rerun the import."""
import base64
import csv
import hashlib
import html
import json
import argparse
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description="Render an existing review-only provider proposal.")
parser.add_argument("--directory", default="generated-artifacts/provider-import")
args = parser.parse_args()
output = (root / args.directory).resolve()
assert (root / "generated-artifacts").resolve() in output.parents, "Reports must remain under generated-artifacts."
summary = json.loads((output / "summary.json").read_text())
assert summary["mode"] == "review-only" and summary["databaseWrites"] == 0
assert sum(summary["totals"].values()) == summary["totalSourceProfiles"]
assert sum(sum(c.values()) for c in summary["byState"].values()) == summary["totalSourceProfiles"]
catalog_names = {}
catalog_root = root / "artifacts/ems-territory-intelligence/dist/public/data/providers"
for state, digest in summary["catalogSha256ByState"].items():
    raw = (catalog_root / f"{state}.json").read_bytes()
    assert hashlib.sha256(raw).hexdigest() == digest, "Catalog changed; rerun the dry run before rendering."
    for record in json.loads(raw):
        ref = record["ref"]
        catalog_names[(ref["state"], ref["source"], ref["id"])] = record["name"]


def csv_cell(value):
    text = "" if value is None else str(value)
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text


with (output / "provider-review.csv").open("w", newline="", encoding="utf-8-sig") as target:
    writer = csv.writer(target)
    writer.writerow(["state", "reported_primary_county_fips", "proposed_county_fips", "source_listing_name",
                     "source_profile_reference", "canonical_identity", "planned_account_id",
                     "disposition", "reason", "source_url", "source_date"])
    count = 0
    for line in (output / "proposals.jsonl").open():
        proposal = json.loads(line)
        ref, identity = proposal["ref"], proposal.get("identity", {})
        key = (ref["state"], ref["source"], ref["id"])
        writer.writerow([csv_cell(v) for v in [
            ref["state"], proposal["reportedCountyFips"], proposal["countyFips"],
            catalog_names[key], "/".join(key), proposal["canonicalKey"],
            proposal.get("plannedAccountId"), proposal["disposition"], proposal["reason"],
            identity.get("sourceUrl"), identity.get("sourceDate"),
        ]])
        count += 1
    assert count == summary["totalSourceProfiles"]
esc = html.escape
totals = summary["totals"]
states = "".join(
    f"<tr><th>{esc(state)}</th><td>{n['propose']:,}</td><td>{n['duplicate']:,}</td><td>{n['hold']:,}</td></tr>"
    for state, n in sorted(summary["byState"].items())
)
reasons = "".join(
    f"<tr><th>{esc(reason)}</th><td>{count:,}</td></tr>"
    for reason, count in sorted(summary["reasons"].items(), key=lambda item: -item[1])
    if "requires end-user approval" not in reason
)
csv_data = base64.b64encode((output / "county-review.csv").read_bytes()).decode()
document = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Provider identity import review</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f2f5f8;color:#172a3e;font:16px/1.55 system-ui,sans-serif}}
main{{max-width:1000px;margin:auto;padding:32px 20px 64px}}h1{{font-size:clamp(26px,5vw,38px);line-height:1.15}}
h2{{font-size:23px;margin-top:36px}}.eyebrow{{font-size:13px;font-weight:750;letter-spacing:.08em;color:#385b7c}}
.intro,.muted{{color:#4b6073}}.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:24px 0}}
.card,section{{background:white;border:1px solid #d8e1ea;border-radius:12px;padding:20px}}.card strong{{font-size:30px;display:block}}
.card span{{font-size:14px}}table{{width:100%;border-collapse:collapse;font-size:14px}}th,td{{padding:10px 8px;border-bottom:1px solid #e1e7ef;vertical-align:top}}
th{{text-align:left;font-weight:650}}td{{text-align:right;font-variant-numeric:tabular-nums}}thead{{background:#eef3f8}}.table-wrap{{overflow:auto}}
a{{color:#164f8d;font-weight:650}}li{{margin-bottom:8px}}@media print{{body{{background:white}}main{{padding:0}}section{{break-inside:auto}}tr,.card{{break-inside:avoid}}}}
</style></head><body><main>
<div class="eyebrow">TERRITORY INTELLIGENCE · REVIEW ONLY</div><h1>Provider identity import proposal</h1>
<p class="intro">Computed {esc(summary['createdAt'])}. All 50 states and Washington, DC. This is a proposal, not a completed import.</p>
<div class="cards"><div class="card"><strong>{summary['totalSourceProfiles']:,}</strong><span>Source profiles examined</span></div>
<div class="card"><strong>{totals['propose']:,}</strong><span>Identities proposed for review</span></div>
<div class="card"><strong>{totals['hold']:,}</strong><span>Held for resolution</span></div>
<div class="card"><strong>0</strong><span>Database writes performed</span></div></div>
<section><h2 style="margin-top:0">What this does—and does not—establish</h2>
<p>The preview API exposed {summary['existingVisibleSavedRecords']:,} saved records during this run.
No record was inserted, updated or deleted. No publication, outreach or task creation occurred.</p>
<p>Proposals retain native identifiers, primary county evidence and source dates. They do not establish current operation,
clinical outcomes, equipment ownership, suppliers, purchasing or county service areas. Public evidence remains separately joined to the provider identity.</p>
<p>Before any future insert, an authorized reviewer must confirm organization role and geography, resolve existing identity conflicts,
and recheck IDs and source claims against the database. Hidden or quarantined records cannot be cleared by an anonymous API snapshot.</p>
<p><a download="county-review.csv" href="data:text/csv;base64,{csv_data}">Download the county review counts</a>.
County FIPS values identify reported primary counties; held records do not receive a proposed county assignment.</p></section>
<h2>Why records were held or skipped</h2><section class="table-wrap"><table><thead><tr><th>Reason</th><th>Profiles</th></tr></thead><tbody>{reasons}</tbody></table></section>
<h2>State review counts</h2><section class="table-wrap"><table><thead><tr><th>State</th><th>Proposed</th><th>Existing duplicates</th><th>Held</th></tr></thead><tbody>{states}</tbody></table></section>
<p class="muted">A separate provider-review CSV includes each source listing, its proposed or held disposition and reason.
The machine-readable proposal and source-asset checksums remain in the ignored generated-artifacts directory.
There is no apply mode. This report contains aggregate counts, not private customer records or review history.</p>
</main></body></html>"""
(output / "review.html").write_text(document)
print("Rendered the existing proposal as a self-contained review report.")
