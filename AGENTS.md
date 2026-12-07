# Project continuity

Start every development session by reading MASTER_DEVELOPMENT_DIRECTIVE.md, EXECUTION_ROADMAP.md, REQUIREMENTS_MATRIX.md, DATA_COVERAGE_REPORT.json, DATA_DISPLAY_MAPPING.json, RESEARCH_BACKLOG.md and VALIDATION_REPORT.md, along with this file. Inspect the current remote main and local changes before editing. These root files govern subsequent work. Preserve the supplied master text and appended interpretation instructions. Historical ATLAS text and its line-number matrix are archived under docs/history, not competing specifications. Incorporate future user-authorized amendments explicitly and retain their history. The directive takes precedence over conflicting historical project guidance.

Apply the [national full-stack completion directive](docs/national-full-stack-completion-directive.md) to reconciliation work and use its [checkpoint](docs/national-full-stack-reconciliation.md) to resume from the latest verified evidence.

Work the highest-priority open roadmap item with usable evidence. If a source is unavailable, enter its reason, affected population and next action in the research backlog and execute independent work. Preserve existing public routes, user records, permissions and historical records. Keep provider, station, billing entity, purchasing authority and geography distinct. Use the existing Replit deployment and GitHub repository.

For each cycle:

1. Baseline the relevant counts and identify the exact source and canonical subject.
2. Implement or correct the existing acquisition, evidence and display pathways. Preserve source date, units, scope and the difference between a proposal, purchase and deployment.
3. Run the production build, coverage reconciliation, relevant tests and rendered checks. Record actual commands and results. The root display registry controls the shared brief's section routing.
4. Regenerate DATA_COVERAGE_REPORT.json with python3 scripts/report-project-coverage.py after the frontend build. Run python3 scripts/check-project-continuity.py and python3 scripts/report-project-coverage.py --check. Check the coverage diff by state and category.
5. Update the roadmap, requirement dispositions, evidence paths, research queue and validation report. Update the mapping registry for changed fields. Check the master and these instructions for authorized changes. Leave a comparable snapshot unchanged when its inputs have not changed.
6. Integrate verified changes on the authorized GitHub branch. Inspect the exact run on that revision, fix failures at their source and record results. Use a separate documentation commit to record a completed run when necessary.
7. Report local build, GitHub verification, deployed revision and live data verification separately. When Replit synchronization is user-managed, provide the exact revision and a live comparison. Never overwrite unsynced Replit edits.

Mark an atomic requirement complete only after the applicable source, identity, backend, internal display, permissions and validation gates pass. Preserve the open obligations of each parent section. A research candidate, configuration, link or successful build alone cannot close an intelligence requirement.

## Medical direction and clinical intelligence

Apply [the clinical implementation contract](docs/clinical-intelligence/IMPLEMENTATION_CONTRACT.md) and [the additive clinical instructions](docs/clinical-intelligence/AGENTS_APPENDIX.md). Resume the next executable item in [the clinical execution queue](docs/clinical-intelligence/EXECUTION_QUEUE.json) using the latest recorded checkpoint.

## Repository integration and release gate

Follow [the repository integration and release gate](docs/repository-integration-release-gate.md). Validate the exact final head and current main; do not merge while a report-generating workflow is still modifying the branch. Review the branch inventory without destructive cleanup. Preserve the separate Replit deployment and database recovery gates.
