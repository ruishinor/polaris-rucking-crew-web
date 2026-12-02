---
name: resume-project
description: Restore project context, reconcile live repository state and continue authorized work without duplicating completed changes. Use for onboarding, interrupted work, checkpoints and outstanding pull requests.
---

# Resume a project

1. Read the root instructions and current checkpoint. Confirm repository identity, canonical branch, current revision, open PRs and relevant check results. Inspect local status if a checkout is available; do not assume it is clean.
2. Compare intended state with actual implementation. Separate merged work, validated candidates, uncommitted changes, deferred work and blockers. Treat inherited claims as unverified until reconciled.
3. Identify the smallest valuable next action and its dependencies. Read only the applicable decisions, contracts and skill. Preserve independent work; do not rebuild a completed feature.
4. Continue authorized independent tasks while a blocker remains. Return to a blocked task when its prerequisite changes, not in a blind polling loop. If an earlier write result is ambiguous, read back actual state before retrying.
5. At a useful handoff, update the existing checkpoint with current refs, actual results, unresolved limits and next action. Never report a PR or deployment as complete from a request alone.

For a new project, establish scope, architecture assumptions, repository access and the first acceptance criteria. Do not bootstrap an application stack before those choices are justified.
