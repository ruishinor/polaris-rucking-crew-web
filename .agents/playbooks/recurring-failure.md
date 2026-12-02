# Recurring failure and interrupted work

Use when a failure family recurs, an operation has an ambiguous result, or work risks being lost. Do not make this a mandatory step for successful routine changes.

1. **Preserve.** Inspect repository, branch, status and ownership of uncommitted work. Save recoverable changes using an approved location before destructive actions. Never put private records or credentials in a checkpoint. Do not force-push, reset or remove unrelated work.
2. **Reconcile.** Obtain the exact failed command, job, revision or remote response. For timeouts or ambiguous mutations, inspect actual refs/provider state before retrying. Do not treat a missing response as a failed write.
3. **Classify.** Distinguish product bug, stale test oracle, generator, environment, permission, dependency or release binding. After repeated avoidable failures, map the full affected source and test family before another speculative push: inputs, consumers, fixtures, generators, manifests and cache where relevant.
4. **Correct.** Reproduce the smallest meaningful case, apply a targeted fix and run affected checks. Avoid blind sleeps, weaker assertions and retries with no changed premise. Use a wider non-aborting suite only if it materially reduces further failures.
5. **Resume.** Reconcile checks and remote state, then continue useful independent work if still blocked. Record the mechanism, correction, observed result and a short recurrence-prevention lesson. Change standing rules only if this pattern is general and the remedy is proportionate.

Rollback or destructive recovery requires the applicable authorization and a verified recovery path. A private archive is access-controlled storage outside the agent-visible checkout, not merely an ignored directory.
