---
name: implement-change
description: Implement an accepted feature, bug fix or bounded improvement while preserving contracts and user work. Use when changing code, schemas, generated assets or product behavior.
---

# Implement a change

Confirm the intended outcome, scope and current base. Inspect relevant code, tests and decisions. If the cause or requirements are materially unclear, use Investigate first.

1. Identify affected inputs, outputs, consumers and failure boundaries. Include generated assets, IDs, schema versions, migrations, caches and external rights where applicable.
2. Choose a small reversible implementation using existing patterns. Preserve unrelated behavior and data. Avoid dependencies and abstractions that lack a demonstrated need.
3. If practical, reproduce the defect or add a meaningful public-interface test before the fix. Otherwise explain why and verify the relevant behavior after the change. Do not add arbitrary test counts or duplicate tests.
4. Implement the bounded change; update affected documentation or contracts in the same change. Inspect the actual diff, including unintended generated or untracked files. Do not stage secrets or unrelated edits.
5. Run applicable existing checks before pushing when the environment allows it. Use hosted checks if local execution is unavailable, and state that limitation. Use Verify for material risks and Ship for remote changes.

Completion means the intended behavior is implemented and appropriately checked, with any remaining uncertainty visible. It does not require unrelated infrastructure or an immediate deployment.
