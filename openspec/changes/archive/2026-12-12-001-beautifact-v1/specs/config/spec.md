<!-- AI-facing. Generated from specs.md. The user reviews review.md. -->

# config Specification

## Purpose

One JSON config defines types, events, modifiers, practice checks, mode, framework, and watch patterns. A command adds a watch pattern. The legend the agent reads is generated from that config.

## ADDED Requirements

### Requirement: One config
One JSON config SHALL define each type's tag, classes, variants, the events each variant carries, child functions, allowed modifiers, and fields. It SHALL also define the practice list, the mode, the framework, and the watch patterns. The framework SHALL be absent when none is chosen. A type or child tag SHALL match `^[a-z][a-z0-9-]*$` and SHALL NOT be script, style, iframe, object, or embed. For a type with an invalid tag, the parser SHALL report the config line, render that type's blocks as a plain `div` with the type's classes, and still write the page. A child with an invalid tag SHALL be reported the same way and render as a plain `div`.
#### Scenario: Invalid tag is refused
- **WHEN** the config gives a type the tag `script`
- **THEN** the report names that config line, the page is written, and that type's blocks are plain `div` elements

#### Scenario: Config drives the page
- **WHEN** a build runs with a config that allows a modifier on a type
- **THEN** a hint that uses that modifier produces the class, and a modifier absent from the config does not

### Requirement: Legend
The parser SHALL generate a compact legend from the config that lists every type with its modifiers, variants, and fields, so the agent puts a type hint on every block and an id only on a block it cites. The legend SHALL be at most 400 tokens.

#### Scenario: Legend lists every configured type
- **WHEN** the legend command runs
- **THEN** the output names every type in the config and tells the agent to write a type hint on every block and an id only on a block it cites

#### Scenario: Legend lists what each type accepts
- **WHEN** the config gives a type one modifier, one variant, and one field, and the legend command runs
- **THEN** the output names that modifier, that variant, and that field beside the type

#### Scenario: Legend token cap
- **WHEN** the generated legend is token-counted
- **THEN** the count is at most 400

### Requirement: Watch list command
A watch-add command SHALL add one pattern to the watch patterns in the config. It SHALL be idempotent, print one line, and work with or without a framework.

#### Scenario: Pattern is added once
- **WHEN** the command runs twice with the same pattern
- **THEN** the config lists the pattern once and each run prints one line

#### Scenario: Works with no framework
- **WHEN** the command runs in a project whose config has no framework
- **THEN** the pattern is added and the framework stays absent

#### Scenario: Config has no framework when none is chosen
- **WHEN** the config is written with no framework
- **THEN** the config has no framework entry
