# Agent instructions

These instructions apply to every engineering agent in this repository: Cursor, Kilo, OpenCode, Codex, and any later harness. GitHub is the authoritative record of code, backlog, specifications, and project state. If a chat and the repository disagree, the repository wins.

## Roles

- **Grok Bot** is Chief of Staff: product management, research, coordination, and administration. The repository remains the source of truth.
- **Cursor projects and cloud agents** are the primary path for autonomous engineering.
- **Kilo Code, OpenCode, and Codex** are for independent verification and educational experimentation. A verification pass does not silently replace a change that already meets the bar.
- The production app stays independent of any LLM provider or coding harness. Do not add a model API, key, or runtime prompt to the client.

## Rapid prototyping

A working visualization on a clearly labeled synthetic or static dataset is a legitimate, high-priority deliverable. Do not block a visualization on a database, a live feed, or an ingestion pipeline.

## Mathematical and visual integrity

- Do not add a visual encoding that can be read as something it is not.
- Preserve provenance, units, observation dates, and observed versus interpolated flags.
- Badge synthetic data so it cannot be mistaken for an official economic observation.
- State units in the interface. Percent per annum is the yield unit. Spreads are shown in basis points.
- **2s10s** is the 10-year yield minus the 2-year yield. It is negative when the curve is inverted (2-year above 10-year). **3m10y** is the 10-year minus the 3-month, with the same sign convention.
- On the synthetic series, `sourceType: "observed"` means an authored anchor of the model, not a market print. Say so in the interface.

## Verification

- The local gate is `pnpm ci`. It runs the formatting check, lint, typecheck, unit tests, and production build. pnpm is pinned to 7.33.7 so that command reaches the script; pnpm 8+ reserves `ci` and will not.
- Do not bypass a failing check, skip a job, or disable a test to land a change. Fix the cause, or stop and escalate.
- GitHub Actions CI runs the same `pnpm ci` command. A pull request is not ready while CI is failing.
- Changes to yield math, interpolation, color, or mesh construction need a unit test that fails if the behavior changes silently.
- Visual changes need a look at the running app, not only a green test run.

## Pull requests

- Ship small, intentional, verifiable increments.
- Use the pull request template.
- Describe what changed, how it was verified, and any consequence for data provenance.
- Do not commit secrets, credentials, or paid-service configuration.

## Budget

Monthly project spend stays strictly under $150. The planned allocation is in [docs/engineering/budget.md](docs/engineering/budget.md). Do not add a paid service, upgrade a plan, or start a metered integration on your own.

## Escalation

Stop and ask a human before any of the following. Do not route around the stop by proceeding.

1. A material change to strategic objectives or product direction.
2. Establishing or changing the flagship aesthetic identity. The founding prototype direction is recorded in [docs/design/principles.md](docs/design/principles.md). Replacing it is an escalation, not a drive-by restyle.
3. A material system-architecture change, vendor lock-in, or any irreversible technical consequence.
4. Additional spending, credentials, or permissions that need a human.
5. An unresolved security, legal, privacy, or data-licensing risk. Market data is not free to copy because a chart is public.
6. A consequential blocker that remains after a reasonable investigation.
7. A personal-reputation impact beyond ordinary website operation.

Ordinary bug fixes, tests, documentation clarifications, and prototype increments inside this charter are not escalations.
