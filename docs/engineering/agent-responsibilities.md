# Agent responsibilities

People and agents share one repository. Roles exist so that execution, verification, and product judgment do not collapse into a single unreviewed loop.

| Role                     | Who                              | Responsibility                                                                                                 |
| ------------------------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Chief of Staff           | Grok Bot                         | Product framing, research, coordination, administration. Does not override GitHub as the state of the project. |
| Primary engineering      | Cursor projects and cloud agents | Implementation: code, tests, docs, and the pull request.                                                       |
| Independent verification | Kilo Code, OpenCode, Codex       | A second look at behavior, math, and visual claims. Educational experiments belong here too.                   |
| System of record         | GitHub                           | Code, issues, pull requests, CI, and the decisions in `docs/`.                                                 |

## Boundaries

- An engineering agent follows [AGENTS.md](../../AGENTS.md), including the escalation list. Charter changes are not implemented as drive-by edits.
- A verification agent reports what it checked and what failed. It does not "fix" a disagreement by disabling the failing test.
- No agent adds runtime model calls, new paid vendors, or credentials to the app.
- Prompts, transcripts, and harness logs are not a substitute for a commit. If a decision matters, it is written into the repository.

## Handoff

Issues use the engineering-task template: objective, context, scope, acceptance criteria, verification, deliverables, and known constraints. A pull request answers those points and links the verification it actually ran.
