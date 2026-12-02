---
name: verify-change
description: Verify a candidate change for correctness, meaningful regressions, security, accessibility and usability. Use for code review, tests, preflight, UI inspection and release readiness.
---

# Verify a change

Define the affected behavior and acceptance criteria before choosing checks. Inspect the actual candidate, base and diff; do not rely on a summary.

| Changed surface | Useful checks |
| --- | --- |
| Documentation or skills | Links, accurate instructions, metadata and task fit. |
| Code or contracts | Existing targeted tests, observable behavior, relevant types/build. |
| Storage or access | Failure/retry, recovery, isolation and denied operations. |
| Sources or generated output | Identity, semantics, completeness and publication scope. |
| UI | Representative user task, empty/error states, focus, keyboard, relevant screen sizes and real-device limits. |
| Performance | Comparable workloads when performance matters; distinguish observations from acceptance. |

Preserve meaningful functional and security assertions. Use test-first where practical, not as a blanket rule. Editorial spelling is advisory unless wording is a contractual requirement; accessible names and correct information remain functional requirements. Run broader regression checks for broad impact or milestones, not every unrelated edit.

Before the first push, trace relevant canonical inputs through consumers and test families. On failure, obtain the first failed step and logs; examine related consumers before editing. Use the recurring-failure playbook if the same family repeatedly fails.

Record actual commands or run links, tested revision/inputs, outcomes, limits and review scope once. A screenshot, automated scan, green badge or self-review alone cannot certify usability, security or independent acceptance. Report no findings when none are supported; do not manufacture defects.
