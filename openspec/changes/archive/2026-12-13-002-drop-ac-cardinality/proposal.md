**Status:** next · **Depends on:** nothing

# Proposal

## What to check

- A fields block never reports an error for its Gherkin shape.
- Field fill, description-list render, and export of the steps that are present stay.
- Extra field labels, Spec Kit one-line scenarios, and the later incomplete-state UI stay out.

## Why

Gherkin does not require one When or a Then. Today RF-06 and RF-17 require one When and at least one Then, so a valid scenario is reported. People and agents who write Gherkin-style acceptance blocks, and anyone who reads the page or the exported feature, need those blocks accepted as written.

## What Changes

- A fields block never reports an error for its Gherkin shape, for every type that has `fields`.
- Missing When, missing Then, more than one When, unusual order, And or But first, and a block with no steps are not reported.
- Those blocks still fill a field from a bold Given, When, Then, And, or But label.
- The page still renders those fields as a description list with `data-field`, in source order.
- `bf export` writes the steps that are present.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hints`: Gherkin fields follow the Gherkin standard and never report a shape error.
- `parser`: lint no longer checks a fields block for its Gherkin shape. Feature export writes the steps that are present.

## Impact

- Lint, page fields, and feature export for every type that has `fields`.
- Locked tests that expect a missing When or missing Then report will change with this approved behavior.
- No new dependency. No new command.

## Out of Scope

- Extra field labels besides Given, When, Then, And, and But.
- Spec Kit one-line scenarios.
- The later incomplete-state UI for a missing When or Then.
- Label matching, the other lint checks, unchanged source bytes, and types that have no `fields`.

## Draft Acceptance Criteria

- **Fields stay in order:** when a fields block lists Given, When, two Then, and But, then the page is a description list whose fields are Given, When, Then, Then, and But.
- **No When is not reported:** when a fields block has Given and Then and no When, then the page shows those fields and the build does not report a missing When.
- **No Then is not reported:** when a fields block has Given and When and no Then, then the page shows those fields and the build does not report a missing Then.
- **More than one When is not reported:** when a fields block has two When steps, then both render in source order and the build does not report the extra When.
- **Unusual order is not reported:** when a fields block lists Then, then When, then And, then the page shows those fields in that source order and the build does not report the order.
- **Export writes present steps:** when export runs on a fields block with Given and Then and no When, then the feature file contains those Given and Then lines.

## Decisions

- [x] D1 ✅ «Every type with fields»
  - 📌 **Decision:** dropping the check covers every type that has `fields`, not only `ac`.
  - ❌ **Rejected:** dropping it only for `ac`.
  - 💡 **Why:** the check currently runs on every type that has `fields`. A custom type would otherwise still be reported.

## Open Questions

(none yet)

## Summary

- [x] «Why and capabilities»
- [x] «Draft acceptance»
- [x] D1 «Every type with fields»
