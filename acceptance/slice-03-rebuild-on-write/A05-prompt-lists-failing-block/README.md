# A5 «Practice prompt lists only the failing block»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A5 «Practice prompt lists only the failing block»
  - 👉 **Do:** Run `hookw docs/login.md`.
  - 👀 **You should see:** one JSON line that starts with `{"hookSpecificOutput"`.
    Its `additionalContext` names `docs/login.md`, and holds one block: `must-task` and `k7m2`.
    The text does not name `x8r5` or «Session timeout».
    `ls beautyfact/docs/docs/login.html` shows the page.
