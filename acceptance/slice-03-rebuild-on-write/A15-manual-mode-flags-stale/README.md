# A15 «Manual flags a stale page»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A15 «Manual flags a stale page»
  - 👉 **Do:** Run `sed -i 's/"mode": "auto"/"mode": "manual"/' beautyfact/config.json`.
    Run `bf build docs/login.md`, then `sed -i 's/15 min/30 min/' docs/login.md`.
    Run `hookw docs/login.md`, then `bf status`.
  - 👀 **You should see:** the hook prints no prompt, then `exit 0`.
    `grep -c '15 min' beautyfact/docs/docs/login.html` prints `1`, so the page was not rebuilt.
    `bf status` prints `stale: docs/login.md beautyfact/docs/docs/login.html`.
