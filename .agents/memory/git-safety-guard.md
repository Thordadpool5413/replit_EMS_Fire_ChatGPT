---
name: Git safety guard
description: How to preserve a dirty Replit checkout during Git synchronization.
---

Before integrating upstream changes, capture the current commit on a recovery branch and preserve staged, unstaged, and unresolved-conflict content. In this Replit shell, metadata-changing Git commands can be blocked until rerun with `DANGEROUSLY_ALLOW_GIT=1`; this is a confirmation guard, not a Git failure.

**Why:** During a sync, the guard blocked branch and index updates even though the user had authorized the Git repair. Recovery branches and file/index snapshots kept all local work recoverable.

**How to apply:** Inspect status and divergence first. Create a recovery branch and save dirty/conflict snapshots, then use the explicit authorization prefix only for the Git operation the user requested. Never force-push, hard-reset, or discard existing changes.

**Why:** On 2026-11-28, unsorted mockup-file discovery rewrote a tracked generated index after preview startup, making a synchronized checkout appear dirty.

**How to apply:** If the Git pane reports uncommitted changes after a preview restart, inspect tracked generated files and sort discovered paths before writing their indexes.

Workflow-file updates need separate GitHub workflow-write permission even when repository reads and ordinary code pushes work.

**Why:** Replit's Git authorization can have repository-content access without workflow scope. Excluding CI changes just to make a push succeed would omit part of the intended safeguards.

**How to apply:** When Git explicitly rejects workflow scope, preserve the complete commit and ask for restored workflow authorization or explicit approval for a code-only handoff before excluding any workflow changes. Do not treat successful repository reads as proof of write permission.
