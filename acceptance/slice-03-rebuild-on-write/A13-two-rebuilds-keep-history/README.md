# A13 «Two rebuilds at once keep both history versions»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A13 «Two rebuilds at once keep both history versions»
  - 👉 **Do:** Run `bf build docs/login.md`. Then `sed -i 's/15 min/20 min/' docs/login.md && bf build docs/login.md`.
    Then `sed -i 's/20 min/30 min/' docs/login.md`, and run:
    ```
    bf build docs/login.md & a=$!
    bf build docs/login.md & b=$!
    wait $a; echo "exit $?"; wait $b; echo "exit $?"
    ```
  - 👀 **You should see:** both `exit 0`.
    `ls beautyfact/history/docs/login.md/` lists only versions `v0001` to `v0003` (a `.md` and a `.html` each).
    `grep -h 'min' beautyfact/history/docs/login.md/v000[123].md` shows `15 min`, `20 min`, and `30 min`, one per file.
