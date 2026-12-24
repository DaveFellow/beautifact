# Gaps across slices

The `/tdd` orchestrator keeps this file. Rules: «Working ahead across slices» in `.agents/skills/tdd/SKILL.md`.

- [ ] G1 «Clean address follows the same rule»: owned by slice 7, blocked by slice 6, found by the slice 6 and 7 planners. Where it stands: slice 7's plan covers it in T6.1 and T6.2, and `tasks.md` has the `Carries over` line.
- [x] G2 «Theme files whose link check fails»: owned by slice 6, blocked by slice 2 releasing `src/theme.ts`, found by the slice 6 implementer and reviewer. Where it stands: `readType` must call `linkedPart` on each template (008-S06-T3.3 fails until then), and `readShell` must add one `W-` line when the check of `theme.html` fails. Fixed in 477234c.
- [ ] G3 «Status of a source whose link check fails»: owned by slice 6, blocked by slice 5 releasing `src/commands.ts`, found by the slice 6 reviewer. Where it stands: `pageStatus` must report `orphan:` only for a missing path (use `isMissing` from `src/files.ts`), and otherwise go on to `readSource`.
