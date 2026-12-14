# Interview

AI-facing. The user does not review this file.

- **Step:** handoff
- **Approved:** intent, scope, spec, design
- **Decided:** slices

## Settled

- Intent: drop the rule that an `ac` block needs one When and at least one Then. For people and agents who write Gherkin-style acceptance blocks, and for anyone who reads the page or the exported feature. Gherkin does not require that shape, so a valid scenario is reported today.
- Scope of the drop: every type that has `fields`, not only `ac`.
- In: drop the missing When / missing Then report for every type that has `fields`. Those blocks still fill fields from a bold Given, When, Then, And, or But label, and still render as a description list with `data-field`, in source order. A block with no When, no Then, or more than one When is not reported. `bf export` writes the steps that are present.
- Out: extra field labels, Spec Kit one-line scenarios, and the later incomplete-state UI for a missing When or Then.
- Stays: label matching, the other lint checks, unchanged source bytes, and types that have no `fields`.
- Spec: a fields block never reports an error for its Gherkin shape. It follows the Gherkin standard: any mix of Given, When, Then, And, and But is accepted, in any order and any count. Missing When, missing Then, more than one When, unusual order, And or But first, and a block with no steps are not reported. Present steps still fill fields and still render as a description list with `data-field`. Export writes the steps that are present. Other lint, such as a missing hint, still reports. Source bytes stay unchanged.
- Design: no new command, file, saved data, or dependency. Everything stays the same except the Gherkin shape report, which is removed. The earlier instructions already cover the behavior.
- Slices: one slice. Drop the Gherkin shape report for every type with `fields`, keep field rendering and export of the steps that are present, and leave other lint as it is.
- Rule: slice split and build order are the agent's decision, not a user question. An unchanged design is also decided, not asked.
- Rule: keep the stack, the rules, and every behavior the user did not change. Do not ask whether those stay the same. Apply a general rule they gave. Use instructions they already gave.

## Open

- none

## Assumptions

- A block with no Gherkin steps still exports its Scenario heading and no step lines — current export shape; the backlog only says export writes the steps that are present.
- A list item that is not a Gherkin step still renders as it does today — this change drops the cardinality report and does not change field rendering.
- The shape check is removed, not turned into a warning — the user said there should be no error in any case.
