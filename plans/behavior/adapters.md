# Adapters
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Framework heading stays untyped
<!-- bf:req -->

- A requirement heading or a scenario heading with no hint SHALL stay untyped.
- For a requirement, the hint SHALL sit on the first line under the heading so an archive copy keeps it.
- A closed hint SHALL NOT change the framework's strict validation result.

#### Requirement without a hint stays untyped
<!-- bf:ac -->

- **When:** a requirement heading has no hint under it
- **Then:** the block stays untyped and the missing hint is reported

#### Hint under the heading survives archive
<!-- bf:ac -->

- **When:** the hint is the first line under a requirement heading and the framework archives that requirement
- **Then:** the archived copy still contains the hint

#### Validation matches a project without the tool
<!-- bf:ac -->

- **When:** a framework project is built
- **Then:** the framework's strict validation result is the same as it was before the tool was added

### Default watch list
<!-- bf:req -->

- Each adapter SHALL list the framework files that need human approval, and that list SHALL be the default watch list.

#### OpenSpec adapter watch list
<!-- bf:ac -->

- **When:** the OpenSpec adapter's list is read
- **Then:** the list is the proposal, the design, the tasks, and the spec deltas of a change

#### Spec Kit adapter watch list
<!-- bf:ac -->

- **When:** the Spec Kit adapter's list is read
- **Then:** the list is the spec, plan, and tasks files of each feature folder

#### No framework
<!-- bf:ac -->

- **When:** init selects none
- **Then:** the watch list is the one the person confirms, and no framework adapter is written
