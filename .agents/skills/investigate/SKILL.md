---
name: investigate
description: Investigate a bug, requirement, architecture decision, data source or code path. Use for reproduction, diagnosis, material ambiguity, source qualification and explanatory walkthroughs before changing implementation.
---

# Investigate

Start with the question and what would change the decision. Inspect the relevant implementation or primary source before proposing a fix. Where useful, reproduce the behavior using a minimal input and compare expected with observed results.

- For defects, find the first failing boundary and distinguish product behavior, test oracle, generated data, environment, permissions and release mismatch. Consider credible alternate causes. Do not invent a cause or patch by guesswork.
- For requirements, resolve existing information first. Clarify user, outcome, constraints, non-goals and observable acceptance. Ask only for consequential missing decisions.
- For external sources, inspect origin, revision/date, rights, permitted use, semantics, units/coordinate reference if relevant, completeness, freshness and transformation limits. A valid format or checksum does not prove accuracy. Do not silently interpret missing values as zero or assume equivalent schemas.
- For design, compare the existing solution, a small change and a credible alternative against the same criteria. Include security, usability, maintenance and opportunity cost where relevant.
- For a walkthrough, trace one real user action or data path through its actual code and state; explain in ordinary language. Do not change code unless requested.

Return the supported conclusion, uncertainty and next useful action. Record a durable decision only if it affects future work. Stop when further investigation is unlikely to change the outcome.
