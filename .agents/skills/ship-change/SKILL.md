---
name: ship-change
description: Reconcile, push, merge or release a validated change within authorization. Use for pull requests, CI gates, production decisions, deployment verification and rollback.
---

# Ship a change

1. Confirm the actual repository, base, candidate head, diff and authorization. Preserve unrelated work and existing protections. Push only the scoped changes. Use the repository pull request template if helpful.
2. Retrieve current required checks and inspect failures. Do not bypass them. For optional repeated checks, reuse a result only when relevant tested inputs, workflow, dependencies, generated assets, fixtures and environment are unchanged or demonstrably equivalent. Record the comparison and limitations. Changed or uncertain inputs require affected validation; equivalence never substitutes for a required check or current security/release validation.
3. Merge eligible authorized work with the expected head where supported. Read back the actual merge and final tree; reconcile post-merge checks. After ambiguous writes, inspect the remote state before retrying.
4. Release only if warranted: routine changes use repository CI; preview at a useful review milestone; production after a validated significant change, milestone or explicit approval. Ask before routine promotion. Respect quotas and access boundaries. A documentation scaffold has no deployment target.
5. For an actual release, confirm provider project, source revision, build result, production alias and relevant live smoke checks separately. Preserve the previous known deployment and rollback instructions. Do not claim readiness based on a provider READY flag alone; report untested surfaces.

Record the candidate, checks, merge result, deployment disposition, remaining blockers and next action in the existing PR/checkpoint. Stop when the authorized scope is complete or no material action remains.
