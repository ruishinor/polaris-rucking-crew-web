# Engineering skills

Read [AGENTS.md](../AGENTS.md) and the [checkpoint](../docs/checkpoint.md) first. Choose one or more skills according to the task; they are not five mandatory stages.

| Entry point | Use when | Instructions |
| --- | --- | --- |
| Resume | Start or continue work; reconcile existing changes. | [resume-project](skills/resume-project/SKILL.md) |
| Investigate | Understand a defect, source, requirement or design choice. | [investigate](skills/investigate/SKILL.md) |
| Implement | Deliver a bounded, authorized change. | [implement-change](skills/implement-change/SKILL.md) |
| Verify | Test, review or assess a user flow. | [verify-change](skills/verify-change/SKILL.md) |
| Ship | Push, merge, release or recover a release decision. | [ship-change](skills/ship-change/SKILL.md) |

Use the [recurring-failure playbook](playbooks/recurring-failure.md) only when the same failure family recurs or a write outcome is ambiguous. Keep a single canonical copy of each skill.

## Discovery

The skills follow the [Agent Skills format](https://agentskills.io/specification). `.agents/skills/` is a supported project location in compatible hosts, including Codex and supported GitHub Copilot clients. Check the actual client and version before relying on automatic discovery. Metadata can be discovered first, with instructions retrieved when relevant. The Copilot instruction bridge points to the same repository rules.

In a connector-only chat, explicitly retrieve the standing rules, checkpoint and relevant skill file. Ordinary links are sufficient; a connector does not automatically load this repository into context. No custom slash command, local runtime or skill installer is included.

## First-use qualification

On a real, bounded task, check whether a fresh agent identifies the correct project and current state, selects the relevant skill, respects scope and records actual checks. Do not infer success from the directory layout. If a host cannot discover skills, read them manually; add a minimal adapter only if repeated use justifies it. Do not duplicate skills for different hosts. Record a significant improvement or recurring problem in [lessons learned](../docs/lessons-learned.md).
