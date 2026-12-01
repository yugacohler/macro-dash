# Budget

Total monthly expenditure stays **strictly under $150**.

## Planned allocation — $130

| Item                               |  Monthly |
| ---------------------------------- | -------: |
| Cursor / Grok Bot subscription     |      $30 |
| Additional Cursor / Grok Bot usage |      $25 |
| Kilo                               |      $35 |
| OpenRouter                         |      $10 |
| ChatGPT                            |      $20 |
| Cloudflare                         |       $5 |
| Domain and CI                      |       $5 |
| **Planned total**                  | **$130** |

## Contingency — $20

The remaining $20 is contingency. It is not a second budget to spend because a tool looks useful.

## Rules

- The production app does not depend on a paid model API. A visitor can load the site with none of the tools above running.
- GitHub Actions and GitHub Pages are the CI and hosting path so far. They fit inside the domain/CI line while they stay on the free tier.
- Adding a paid data vendor, a hosted database, a model endpoint, or a plan upgrade requires a human. That is escalation item 4 in [AGENTS.md](../../AGENTS.md).
- Agents do not enter card details, rotate the allocation, or start a trial that converts to a charge.
