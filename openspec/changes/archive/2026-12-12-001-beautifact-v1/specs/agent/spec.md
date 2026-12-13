<!-- AI-facing. Generated from specs.md. The user reviews review.md. -->

# agent Specification

## Purpose

The agent receives a generated skill and one short always-on line. A watched write rebuilds the page without sending the HTML or the structural issues back to the parent.

## ADDED Requirements

### Requirement: Generated skill
A skill generated from the config SHALL load when the agent writes an SDD artifact. It SHALL include the legend, the hint rule, and the practice sentence shapes. A must requirement SHALL be cited by a task. The skill SHALL tell the agent to run the watch-add command for an approval file that no pattern matches. A task SHALL state "done when". A removed requirement SHALL state a reason. The skill, including the legend, SHALL be at most 1000 tokens. Text from the config SHALL be cleaned before it goes into the skill, as the practice prompt cleans source text.

#### Scenario: Skill carries the three sentence shapes
- **WHEN** the skill is generated
- **THEN** it tells the agent to hint every block and write an id only on a block it cites, to cite each must requirement from a task, to write "done when" on a task, and to give a reason when a requirement is removed

#### Scenario: Hidden characters stay out of the skill
- **WHEN** a type name in the config holds invisible characters, such as tag characters or variation selectors, and the skill is generated
- **THEN** neither skill file holds any of those characters

#### Scenario: Skill token cap
- **WHEN** the generated skill is token-counted
- **THEN** the count, including the legend, is at most 1000

### Requirement: Always-on line
One always-loaded line SHALL tell the agent to put a type hint on every block, an id only on a block it cites, and to never read the tool directory. The line SHALL be at most 40 tokens.

#### Scenario: Line is present and short
- **WHEN** init finishes
- **THEN** the always-loaded agent file contains that one line and the line is at most 40 tokens

### Requirement: Read guard
Where the agent supports a deny rule, a read of the tool directory SHALL be denied. This phase SHALL install that rule for Claude Code and for Cursor.

#### Scenario: Read of the tool directory is denied
- **WHEN** the agent tries to read a file in the tool directory
- **THEN** the read is denied

### Requirement: Silent hook
After a watched write in auto mode, a build SHALL run. Structural issues and the page SHALL NOT return to the parent. One practice prompt MAY go to a subagent and SHALL list only the failing blocks. That prompt SHALL be the only thing the hook prints, and the parent SHALL pass it on unread. For Claude Code the hook SHALL print it inside one JSON object, as `hookSpecificOutput.additionalContext` with `hookEventName` `PostToolUse`. For Cursor it SHALL print the plain text. An unwatched write SHALL build nothing. This phase SHALL hook Claude Code and Cursor. The hook SHALL add at most 1 s per write.

#### Scenario: Practice prompt lists only the failing block
- **WHEN** a watched file has one practice miss
- **THEN** the hook prints the practice prompt, in the calling tool's form, and nothing else, the parent receives no page, and the prompt names only that block

#### Scenario: Watched write rebuilds with no agent output
- **WHEN** auto mode writes a watched file
- **THEN** the page is rebuilt and the agent receives no build output

#### Scenario: Unwatched write builds nothing
- **WHEN** auto mode writes a file outside the watch list
- **THEN** nothing is built and no source file is read

#### Scenario: Hook input that is not a tool call builds nothing
- **WHEN** the hook receives input that is empty, is not valid JSON, or names a path outside the project root
- **THEN** nothing is built, nothing is printed for the agent, and the hook exits with code 0

### Requirement: Practice fix prompt
After the whole file is parsed, one prompt SHALL list only the failing blocks or lines and go to a subagent. That subagent SHALL rewrite only that delta. The page SHALL still be written, the command SHALL still succeed, and the person SHALL NOT be stopped. Source text in the prompt SHALL be quoted as data and cleaned as a report line is, and invisible tag characters SHALL be removed too.

#### Scenario: Subagent gets only the failing lines
- **WHEN** a watched file has a practice miss
- **THEN** the prompt lists only the failing blocks or lines and the rewrite touches only that delta

#### Scenario: Prompt carries source text as cleaned data
- **WHEN** a failing block holds an escape sequence, a bidi control, and invisible tag characters
- **THEN** the prompt quotes the block's visible text and holds none of those characters

### Requirement: File watcher
A file watcher SHALL rebuild watched files written outside the agent hook, including a framework archive command. The watcher SHALL ignore writes inside the tool directory. It SHALL read a symlinked file only under the rule a build follows. Several writes to one file in a short burst SHALL rebuild it once.

#### Scenario: Archive is rebuilt by the watcher
- **WHEN** a framework archive writes a watched file without going through the agent hook
- **THEN** the watcher rebuilds that file

#### Scenario: Watcher ignores the tool directory
- **WHEN** a rebuild writes a page, an id registry, or a log line in the tool directory
- **THEN** the watcher starts no rebuild for it

#### Scenario: Watcher skips a symlink that leaves the project
- **WHEN** a watched path is a symlink whose real path is outside the project root and it is written
- **THEN** nothing is built and one warning line is logged

#### Scenario: A burst of writes rebuilds once
- **WHEN** one watched file is written five times in a short burst
- **THEN** its page is rebuilt once, from the last content

### Requirement: Rebuilds at the same time
Two or more rebuilds or identify commands that run at the same time SHALL each keep the other's work. No id, history version, or log line SHALL be lost.

#### Scenario: Two rebuilds at once keep both ids
- **WHEN** eight identify commands run at the same time, each on its own file
- **THEN** the id registry holds all eight ids

#### Scenario: Two rebuilds at once keep both history versions
- **WHEN** two rebuilds of the same changed file run at the same time
- **THEN** the history holds one new version, and no version is overwritten
- **AND** on Linux, a lock that is a named pipe, or a tool folder made read-only with `chmod`, never makes a build hang
- **AND** on Windows, those two setups cannot be created, so that behavior is not verified
