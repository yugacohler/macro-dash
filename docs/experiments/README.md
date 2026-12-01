# Experiment log

Macro Dash treats autonomous engineering as an experiment. This file is the lightweight log. Append one row per accepted change that an agent shipped, or per verification pass worth keeping. Do not invent a number you did not measure. Write `unrecorded` and leave the cell honest.

## Fields

| Field                   | What to record                                                            |
| ----------------------- | ------------------------------------------------------------------------- |
| `date`                  | ISO date the change was accepted or the review finished                   |
| `change`                | Pull request or short description of the accepted change                  |
| `model`                 | Model name and version that did the work                                  |
| `harness`               | Cursor, Kilo, OpenCode, Codex, or another harness                         |
| `cost_usd`              | Cost attributable to that accepted change, in USD                         |
| `completion_time`       | Wall time from start of the attempt to the accepted result                |
| `human_intervention`    | What a person had to do, or `none`                                        |
| `first_pass_acceptance` | `yes` if the first complete attempt was accepted, otherwise `no`          |
| `defects`               | Defects or regressions found after the attempt, or `none known`           |
| `visual_quality`        | Short note on the visual result when the change is visual                 |
| `independent_review`    | Who reviewed it independently, and whether the review changed the outcome |

Rates such as first-pass acceptance over time are computed from the `first_pass_acceptance` column. Do not keep a second, hand-waved percentage.

## Log

| date       | change                                                             | model    | harness | cost_usd   | completion_time | human_intervention | first_pass_acceptance | defects    | visual_quality                                                                                                                  | independent_review |
| ---------- | ------------------------------------------------------------------ | -------- | ------- | ---------- | --------------- | ------------------ | --------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 2026-12-01 | Hypsometric Plan topographic heatmap, issue #11                    | Grok 4.7 | Cursor  | unrecorded | unrecorded      | none               | pending               | none known | Dark-observatory plan: yield as a fixed 0–16% ramp, 100 bp contours, inversion hatch and 2s10s strip kept off the yield channel | not yet run        |
| 2026-12-01 | Temporal Current ribbon prototype for #10                          | Grok 4.7 | Cursor  | unrecorded | unrecorded      | none               | unrecorded            | none known | Luminous trail on the obsidian field, distinct from the terrain. Inversion stays on the 2s10s filament.                         | not yet run        |
| 2026-12-01 | Treasury par-yield import and research notes for #6, #14, #15, #24 | Grok 4.7 | Cursor  | unrecorded | unrecorded      | none               | pending               | none known | No visual change. Official prints stay out of the synthetic prototypes.                                                         | not yet run        |
| 2026-12-01 | Default the three prototypes to official Treasury par yields, #19  | Grok 4.7 | Cursor  | unrecorded | unrecorded      | none               | pending               | none known | Official badge on the real series. Synthetic badge remains behind `?data=synthetic`. Unpublished tenors stay blank.             | not yet run        |

## Example row (not a measurement)

Delete this explanation if you copy the row. Values in parentheses are placeholders, not results.

`2026-12-01 | (PR title) | (model) | (harness) | (cost or unrecorded) | (time or unrecorded) | (what a person did) | (yes/no) | (none known) | (note) | (reviewer or not yet run)`
