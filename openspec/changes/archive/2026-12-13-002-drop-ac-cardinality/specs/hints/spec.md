# hints Specification

## MODIFIED Requirements

### Requirement: Gherkin fields
In a block whose type has fields, a list item that starts with a bold Given, When, Then, And, or But label, any case, SHALL fill that field. The page SHALL render the fields as a description list with a field attribute, in source order. The block SHALL accept any mix of those labels, in any order and any count, as the Gherkin standard does. The build SHALL NOT report an error for the block's Gherkin shape, including a missing When, a missing Then, more than one When, an unusual order, And or But as the first step, and a block with no steps.

#### Scenario: Given When two Then and But
- **WHEN** a fields block lists Given, When, two Then, and But
- **THEN** the page is a description list whose fields are Given, When, Then, Then, and But

#### Scenario: Missing When or Then is reported
- **WHEN** an acceptance block has no When or no Then
- **THEN** the page shows the fields that are present, and the build does not report that shape

#### Scenario: Missing When is not reported
- **WHEN** a fields block lists Given and Then and has no When
- **THEN** the page shows those fields in source order, and the build does not report a missing When

#### Scenario: Missing Then is not reported
- **WHEN** a fields block lists Given and When and has no Then
- **THEN** the page shows those fields in source order, and the build does not report a missing Then

#### Scenario: More than one When is not reported
- **WHEN** a fields block lists two When steps
- **THEN** both When fields appear in source order, and the build does not report the extra When

#### Scenario: Unusual order is not reported
- **WHEN** a fields block lists Then, then When, then And
- **THEN** the page shows those fields in that source order, and the build does not report the order

#### Scenario: And or But first is not reported
- **WHEN** a fields block starts with And
- **THEN** the page shows that And field, and the build does not report the first step

#### Scenario: No steps is not reported
- **WHEN** a fields block has no Given, When, Then, And, or But step
- **THEN** the build does not report a missing When or a missing Then

#### Scenario: Custom type with fields is not reported
- **WHEN** a type other than acceptance has fields, and its block lists Given and Then and has no When
- **THEN** the page shows those fields in source order, and the build does not report a missing When

#### Scenario: Other lint still reports
- **WHEN** a fields block has no When, and a heading in the same file has no hint
- **THEN** the build reports the missing hint, and does not report a missing When
