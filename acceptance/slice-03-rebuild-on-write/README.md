# Slice 3 acceptance, scripted

## What to check
- [`SUMMARY.txt`](SUMMARY.txt): the result of every step from the last run.
- A6 is not automated: a model has to do the rewrite.
- The evidence is a machine's run. It does not replace your own acceptance.

## Run

From the repo root:

```
acceptance/slice-03-rebuild-on-write/run-all.sh
```

- It needs `bash`, GNU `sed`, `node`, and installed npm packages.
- It builds the tool, runs the test suite, then runs every step.
- Each step works in a temporary folder, never in the repo.
- It overwrites `SUMMARY.txt` and every `evidence.txt`.

## Steps

- [A1](A01-watched-write-silent/README.md) «Watched write rebuilds with no agent output»
- [A2](A02-unwatched-write/README.md) «Unwatched write builds nothing»
- [A3](A03-input-not-a-tool-call/README.md) «Hook input that is not a tool call builds nothing»
- [A4](A04-hook-time-cap/README.md) «Hook adds at most 1 s per write» (not a scenario, checked by hand per QR2)
- [A5](A05-prompt-lists-failing-block/README.md) «Practice prompt lists only the failing block»
- [A6](A06-model-rewrite-only-failing/README.md) «Subagent gets only the failing lines» (the rewrite half, by hand)
- [A7](A07-prompt-text-is-cleaned/README.md) «Prompt carries source text as cleaned data»
- [A8](A08-watcher-rebuilds/README.md) «Archive is rebuilt by the watcher»
- [A9](A09-watcher-ignores-tool-folder/README.md) «Watcher ignores the tool directory»
- [A10](A10-watcher-skips-outside-symlink/README.md) «Watcher skips a symlink that leaves the project»
- [A11](A11-burst-of-writes/README.md) «A burst of writes rebuilds once»
- [A12](A12-two-rebuilds-keep-ids/README.md) «Two rebuilds at once keep both ids»
- [A13](A13-two-rebuilds-keep-history/README.md) «Two rebuilds at once keep both history versions»
- [A14](A14-auto-mode-rebuilds/README.md) «Auto rebuilds a watched write»
- [A15](A15-manual-mode-flags-stale/README.md) «Manual flags a stale page»
