# Working ahead across slices

Follow this file only when `max_parallel_slices` in `.workflow/config.json` is more than 1. It needs an agent that can work in a separate git worktree, such as T3 Code's `delegate_task` with `isolation: "worktree"`.

## Plan and write tests early

1. **Plan every slice while the first one is built.** Start a `test-planner` for each one in parallel, run the coverage check on each plan, and ask all the Tier-3 questions together.
2. **Write later tests on their own branch.** After the first slice is committed, start a `test-writer` in a worktree for each later slice, two at a time at most. Each one commits its tests to a local branch, `<NNN>-s<NN>-red`.
3. **Audit early if you like.** The `test-auditor` may judge a red branch before its slice starts. Later, audit only the tests that changed after that.

## Check again before you use early work

At the start of each slice, and again before green:

1. Read `gaps.md`, and what earlier slices changed since the red branch started.
2. Correct the test plan where it relies on something that changed.
3. Bring the tests over from the red branch, and send the `test-writer` only the ones that no longer fit.
4. Run every mechanical check of step 2 on the main branch, then audit and lock as usual. Early tests skip no check.

## Record gaps that belong to another slice

When an agent finds one, add an entry to `implementation/<change>/gaps.md`:

```markdown
- [ ] G<n> «<what>»: owned by slice <N>, blocked by <what must happen first>, found by <role and slice>. Where it stands: <what exists, and the next step>.
```

- Start an entry as soon as its blocker is gone.
- When the owning slice is already accepted, fix the gap in the current slice, with its own failing test first.
- Check the entry off in the commit that fixes it. A change is finished only when every entry is checked.

## Several slices in green at once

Each slice has its own chat and worktree. Never run more than `max_parallel_slices` at once.

The chats share one board, `.workflow/state/claims.json`, in the **main checkout**:

```json
{ "claims": {}, "waiting": [], "merge_queue": [], "mutation_running": null }
```

- **Read the board** before green, before mutation testing, before a merge, and before you start another slice. Change only your own entries.
- **Claim** the slice before green, with your chat's id and only the source and config files you will really edit.
- **Wait** when you need a file another slice claimed. Do everything else first, commit on your branch, add yourself to `waiting`, and end your turn. If two slices wait for each other, the lower number goes first.
- **Wake** the chats that wait for you when you release a file, with `t3_thread_send`. Nothing else wakes them.
- **Sync** before you merge: merge the main branch into yours, fix conflicts in your worktree, and run `checks run verify` there. Audit again only the source files that conflicted or that both sides changed.
- **Merge** one branch at a time, by fast-forward only, when the main checkout is clean and has no slice between red and acceptance. Otherwise, add yourself to `merge_queue`.
- **After a merge,** run `tests_lock lock "<slice>-merged"` and `tests_lock unlock --keep-baseline` in the main checkout. Release your claim, and wake the chats that wait.
- **Number decisions last.** Two slices can pick the same id, so give each decision its final one after the last sync.

## Share the machine

- Only one mutation run at a time. Set `mutation_running` before it, and clear it after. Other work can continue beside it, but nothing may edit the checkout where it runs.
- A mutation tool can count a timeout as a caught mutant. If there are many timeouts, run those files again when the machine is quieter.
- A timing test can fail under load. Run it once alone before you treat the failure as real.
