# Repository integration and release gate

The existing repository and Replit runtime remain authoritative. This is a read-only supplement to Profile presentation, Project continuity and scripts/verify_main_checks.py, not a replacement.

Before integrating a PR:
1. Pin main and PR head SHAs; reconcile upstream and preserve local work. Use non-force updates.
2. Finish generated coverage and eligibility report commits before starting the final PR checks. If a workflow changes the head, the previous check results do not certify the new head.
3. Require successful integration-base, verify, evidence-security and governing-requirements checks when applicable, on the exact final head and current base. Verify the current refs immediately before merging. Do not use skipped or older results as proof. Documentation-only changes may not trigger Profile presentation; required-check configuration must account for that rather than labeling skipped work verified.
4. After merge, verify the actual main revision and its applicable push checks. Separately verify Replit working tree, runtime release, database backup/migration status, and published revision; source integration is not deployment.

The Repository integration gate workflow checks that the PR includes current fetched main. It runs a read-only branch inventory weekly and on demand, with JSON output in the workflow artifact. The inventory records each branch tip, merge base, ahead/behind counts and divergent paths. Reachability is proof of ancestry only; equal tip paths are not proof of historical evidence completeness. Investigate differing paths for legitimate new work, superseded content, or intentional source-only histories. Never automatically merge or delete a historical branch. Do not merge data-only branches into application history.

Repository enforcement is separate: configure GitHub branch protection/rulesets to require a pull request, applicable successful checks and an up-to-date base, with no routine bypass. The code does not change administrative settings. An advisory check alone cannot stop a privileged merge.

The December 4 recovery identified PR #238 merging before the report commit, corrected by PR #239. The CMS integration was recovered in PR #240; dedicated combined validation passed (run 47470027858). The full branch inventory and production synchronization require independent verification. The recurring public discovery workflow is explicitly opt-in through ATLAS_PUBLIC_DISCOVERY_ENABLED; do not silently enable it or treat a skipped run as successful acquisition.
