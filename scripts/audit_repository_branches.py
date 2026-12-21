#!/usr/bin/env python3
"""Read-only branch inventory. Never merges, deletes, pushes or classifies differing evidence as obsolete."""
import argparse
import collections
import json
import subprocess
from pathlib import Path

def git(*args, allowed=(0,)):
    r = subprocess.run(["git", *args], capture_output=True)
    if r.returncode not in allowed:
        raise RuntimeError(f"git {args[0]} failed ({r.returncode}): {r.stderr.decode(errors='replace')}")
    return r

def value(*args):
    return git(*args).stdout.decode().strip()

def paths(old, new):
    raw = git("diff", "--name-only", "-z", "--no-renames", old, new, "--").stdout
    return {p.decode(errors="surrogateescape") for p in raw.split(b"\0") if p}

def classify(main, tip):
    common = git("merge-base", main, tip, allowed=(0, 1))
    if common.returncode == 1:
        return {"status": "unrelated_history_review", "mergeBase": None, "changedPaths": None, "differentPaths": None}
    merge_base = common.stdout.decode().strip()
    ahead, behind = map(int, value("rev-list", "--left-right", "--count", f"{tip}...{main}").split())
    if ahead == 0:
        return {"status": "reachable_from_main", "mergeBase": merge_base, "ahead": ahead, "behind": behind, "changedPaths": [], "differentPaths": []}
    changed = paths(merge_base, tip)
    different = changed & paths(main, tip)
    return {"status": "review_required" if different else "tip_changes_already_present",
            "mergeBase": merge_base, "ahead": ahead, "behind": behind,
            "changedPaths": sorted(changed), "differentPaths": sorted(different)}

def inventory():
    refs = value("for-each-ref", "--format=%(refname)%09%(objectname)%09%(symref)", "refs/remotes/origin")
    rows = []
    main = value("rev-parse", "refs/remotes/origin/main")
    for line in refs.splitlines():
        parts = line.split("\t")
        name, tip = parts[:2]
        if len(parts) > 2 and parts[2]:
            continue
        branch = name.removeprefix("refs/remotes/origin/")
        if branch == "main":
            continue
        rows.append({"branch": branch, "tip": tip, **classify(main, tip)})
    counts = collections.Counter(row["status"] for row in rows)
    return {"schemaVersion": 1, "mainSha": main, "branchCountIncludingMain": len(rows) + 1,
            "counts": dict(sorted(counts.items())), "branches": rows,
            "limitations": "Fetched-ref snapshot only. A differing path may be superseded or contain unique work. Tip equivalence is not proof of historical commit equivalence. Unrelated histories may be intentional data-only feeds. No automatic merge or deletion."}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("generated-artifacts/repository-integration/branch-inventory.json"))
    args = parser.parse_args()
    report = inventory()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=True) + "\n")
    print(json.dumps({k: v for k, v in report.items() if k != "branches"}, indent=2))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
