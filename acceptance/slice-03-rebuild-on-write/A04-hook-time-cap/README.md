# A4 «Hook adds at most 1 s per write» (not a scenario, checked by hand per QR2)

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A4 «Hook adds at most 1 s per write» (not a scenario, checked by hand per QR2)
  - 👉 **Do:** Run `fresh`, then `cp "$REPO/specs.md" docs/specs.md`. Then run `time hookw docs/specs.md`.
  - 👀 **You should see:** `real` is at most `1.000s`.
    If `specs.md` is not at the repo root, stop and report it.
