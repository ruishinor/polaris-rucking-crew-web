# Lessons learned

These are reusable lessons adapted from previous engineering work, not claims that this new project has already experienced failures or demonstrated improvements.

| Failure pattern | Retained practice |
| --- | --- |
| Repeated work from stale state | Inspect live refs, actual checks and existing work before changing anything. |
| One-error-per-push remediation | Inspect the affected source and test family; preflight relevant inputs and consumers together. |
| Accidental data or draft loss | Preserve recoverable work and verify restore/retry at relevant boundaries. |
| Ambiguous remote writes | Read back state before another mutation. |
| Tests passing but users blocked | Check real task behavior and meaningful failure modes, not only assertions or screenshots. |
| False completion claims | Separate implementation, validation, merge and release; record actual evidence and limits. |
| Excessive deployments | Use CI for routine changes, consolidate preview and production releases, respect quota holds. |
| Governance becoming its own product | Keep the ordinary path small; add infrastructure only when a real recurring need justifies it. |

For new lessons, record the observed event and source, causal mechanism (or uncertainty), correction, verification and remaining limit. Prefer one durable actionable change over repeated retrospective documents. Revisit a rule when it creates unnecessary work or no longer addresses the actual problem.
