#!/usr/bin/env python3
"""Read-only verification of required GitHub checks on the current main SHA."""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


API_ROOT = "https://api.github.com"


def _request_json(url: str, token: str) -> tuple[Any, str | None]:
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "main-check-verifier",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response), response.headers.get("Link")
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"GitHub API returned HTTP {error.code}: {detail}") from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise RuntimeError(f"Could not reach GitHub API: {error}") from error


def _get_all_pages(url: str, token: str, collection: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    next_url: str | None = url
    while next_url:
        payload, link_header = _request_json(next_url, token)
        if isinstance(payload, list):
            page_items = payload
        elif isinstance(payload, dict) and isinstance(payload.get(collection), list):
            page_items = payload[collection]
        else:
            raise RuntimeError(f"GitHub API response did not contain {collection}.")
        items.extend(page_items)
        next_url = None
        if link_header:
            for entry in link_header.split(","):
                match = re.match(r'\s*<([^>]+)>;\s*rel="next"', entry)
                if match:
                    next_url = match.group(1)
                    break
    return items


def _timestamp(record: dict[str, Any]) -> str:
    return str(
        record.get("started_at")
        or record.get("completed_at")
        or record.get("created_at")
        or record.get("updated_at")
        or ""
    )


def _record_state(record: dict[str, Any], source: str) -> tuple[str, str]:
    if source == "check":
        status = record.get("status")
        conclusion = record.get("conclusion")
        if status != "completed":
            return "pending", f"Check is {status or 'not started'}."
        if conclusion == "success":
            return "successful", "Check completed successfully."
        if conclusion == "cancelled":
            return "cancelled", "Check was cancelled."
        if conclusion == "skipped":
            return "missing", "Check was skipped; it is not verified."
        return "failed", f"Check concluded {conclusion or 'without a result'}."

    state = record.get("state")
    if state == "success":
        return "successful", record.get("description") or "Status completed successfully."
    if state == "pending":
        return "pending", record.get("description") or "Status is still pending."
    return "failed", record.get("description") or f"Status concluded {state or 'without a result'}."


def evaluate_required_checks(
    required_checks: list[str],
    check_runs: list[dict[str, Any]],
    statuses: list[dict[str, Any]],
    fallback_url: str | None = None,
) -> list[dict[str, Any]]:
    """Select the latest exact-name result for each required check."""
    results: list[dict[str, Any]] = []
    for name in required_checks:
        candidates: list[tuple[str, dict[str, Any]]] = [
            ("check", run) for run in check_runs if run.get("name") == name
        ]
        candidates.extend(
            ("status", status) for status in statuses if status.get("context") == name
        )
        if not candidates:
            results.append(
                {
                    "name": name,
                    "state": "missing",
                    "summary": "No check result exists for this exact required name; not yet verified.",
                    "url": None,
                }
            )
            continue
        suite_ids = {
            (record.get("check_suite") or {}).get("id")
            for source, record in candidates
            if source == "check" and (record.get("check_suite") or {}).get("id") is not None
        }
        if len(suite_ids) > 1:
            results.append(
                {
                    "name": name,
                    "state": "missing",
                    "summary": (
                        "Multiple workflow runs expose this same check name; "
                        "the required result is ambiguous and not verified."
                    ),
                    "url": None,
                }
            )
            continue

        source, record = max(candidates, key=lambda candidate: _timestamp(candidate[1]))
        state, summary = _record_state(record, source)
        if source == "check":
            output = record.get("output") or {}
            summary = output.get("summary") or output.get("title") or summary
            summary = str(summary).strip()[:1200]
            url = record.get("html_url") or record.get("details_url")
        else:
            url = record.get("target_url") or fallback_url
        results.append(
            {
                "name": name,
                "state": state,
                "summary": str(summary).strip() or "No summary supplied.",
                "url": url,
            }
        )
    return results


def _markdown_escape(value: str) -> str:
    flattened = " ".join(value.replace("\r", " ").replace("\n", " ").split())
    return re.sub(r"([\\`*_{}\[\]()#+.!|>~-])", r"\\\1", flattened)


def format_report(
    sha: str,
    results: list[dict[str, Any]],
    main_still_current: bool = True,
    latest_sha: str | None = None,
) -> str:
    all_successful = main_still_current and bool(results) and all(
        result["state"] == "successful" for result in results
    )
    outcome = "VERIFIED: every required check succeeded." if all_successful else (
        "NOT YET VERIFIED: one or more required checks are pending, missing, cancelled, "
        "or unsuccessful."
    )
    lines = [
        "## Required checks for `main`",
        "",
        f"Exact `main` commit SHA read for this verification: `{sha}`",
        "",
    ]
    if not main_still_current:
        lines.extend(
            [
                f"**`main` advanced during verification to `{latest_sha}`; this result is not current.**",
                "",
            ]
        )
    lines.extend([f"**{outcome}**", ""])
    for result in results:
        label = _markdown_escape(result["name"])
        summary = _markdown_escape(result["summary"])
        url = result.get("url")
        evidence = f" ([GitHub details]({url}))" if url else ""
        lines.append(f"- **{label} — {result['state']}**: {summary}{evidence}")
    if not results:
        lines.append("- **Missing required-check configuration**: no checks were supplied.")
    return "\n".join(lines) + "\n"


def main() -> int:
    repository = os.environ.get("GITHUB_REPOSITORY", "").strip()
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    raw_required = os.environ.get("REQUIRED_CHECKS", "")
    required_checks = list(dict.fromkeys(
        line.strip() for line in raw_required.splitlines() if line.strip()
    ))

    if not repository or not token:
        message = "Verification unavailable: GITHUB_REPOSITORY and GITHUB_TOKEN are required."
        print(message, file=sys.stderr)
        _write_summary(summary_path, f"## Required checks for `main`\n\n**{message}**\n")
        return 2
    if not required_checks:
        message = "Verification unavailable: no required check names were supplied."
        print(message, file=sys.stderr)
        _write_summary(summary_path, f"## Required checks for `main`\n\n**{message}**\n")
        return 2

    try:
        encoded_repo = urllib.parse.quote(repository, safe="/")
        ref_url = f"{API_ROOT}/repos/{encoded_repo}/git/ref/heads/main"
        sha = _read_main_sha(ref_url, token)

        check_runs = _get_all_pages(
            f"{API_ROOT}/repos/{encoded_repo}/commits/{sha}/check-runs?per_page=100",
            token,
            "check_runs",
        )
        statuses = _get_all_pages(
            f"{API_ROOT}/repos/{encoded_repo}/commits/{sha}/statuses?per_page=100",
            token,
            "statuses",
        )
        latest_sha = _read_main_sha(ref_url, token)
        main_still_current = latest_sha == sha
        fallback_url = (
            f"https://github.com/{urllib.parse.quote(repository, safe='/')}"
            f"/commit/{sha}/checks"
        )
        results = evaluate_required_checks(
            required_checks, check_runs, statuses, fallback_url=fallback_url
        )
        report = format_report(sha, results, main_still_current, latest_sha)
        print(report, end="")
        _write_summary(summary_path, report)
        return (
            0
            if main_still_current
            and all(result["state"] == "successful" for result in results)
            else 1
        )
    except (RuntimeError, AttributeError, KeyError, ValueError) as error:
        message = f"Verification unavailable; checks are not verified: {error}"
        print(message, file=sys.stderr)
        _write_summary(summary_path, f"## Required checks for `main`\n\n**{message}**\n")
        return 2


def _write_summary(path: str | None, report: str) -> None:
    if path:
        with open(path, "a", encoding="utf-8") as summary_file:
            summary_file.write(report)


def _read_main_sha(ref_url: str, token: str) -> str:
    ref, _ = _request_json(ref_url, token)
    sha = ref.get("object", {}).get("sha") if isinstance(ref, dict) else None
    if not isinstance(sha, str) or not re.fullmatch(r"[0-9a-fA-F]{40}", sha):
        raise RuntimeError("GitHub did not return a full 40-character main commit SHA.")
    return sha


if __name__ == "__main__":
    raise SystemExit(main())
