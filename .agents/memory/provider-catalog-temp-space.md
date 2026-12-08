---
name: Provider catalog temporary storage
description: Recover from stale generated provider snapshots filling temporary storage.
---

Large provider-directory snapshots are generated under temporary storage during development and frontend builds. In this workspace, a Vite workflow restart did not reclaim snapshots from earlier processes; seven orphaned snapshots consumed 4.1 GB and caused `ENOSPC` while the next provider snapshot was being generated. The snapshots were reproducible from the checked-in source and no active assembler process was using them.

**Why:** a full temporary filesystem makes both provider-data loading and the frontend build fail, even when the workspace filesystem has ample free space.

**How to apply:** before a build after heavy browser checks or workflow restarts, inspect temporary-filesystem usage and the sizes of generated provider snapshots. Confirm no active assembler process references them, then remove only orphaned generated snapshots. Never clear an active snapshot or workspace data.
