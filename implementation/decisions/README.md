# Decisions

Choices the AI made without asking. Each can be noticed and is easy to change.

- **One file per part of the project.** Parts use the spec folder names. `general.md` holds the rest.
- **Files appear when a part gets its first choice.**
- **Each decision has:** an id, the value, why, and where to change it.
- **Other options** are listed below it, with why each was not chosen. If none are listed, there was only one.
- **To change one:** name its file and id, such as "change D3 in `parser.md` to 100".
- **Not here:** decisions you made. Those are in [`plans/`](../../plans/architecture.md).
- **Older entries** name `specs.md`, `design.md`, or `RF-…` ids. Those files were merged into `plans/` after change 008, and git still has them.
