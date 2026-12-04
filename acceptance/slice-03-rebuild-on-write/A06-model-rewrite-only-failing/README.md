# A6 «Subagent gets only the failing lines» (the rewrite half, by hand)

## Run

From this folder:

```
./run.sh
./run.sh check <folder it printed>
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A6 «Subagent gets only the failing lines» (the rewrite half, by hand)
  - 👉 **Do:** Run `hookw docs/login.md` and copy the `additionalContext` text.
    Give that text to an agent chat and let it rewrite `docs/login.md`.
    Then run `diff beautyfact/fixture-login.md.txt docs/login.md`.
  - 👀 **You should see:** only the `k7m2` block changed.
    The `m4q1` and `x8r5` blocks match the fixture.
