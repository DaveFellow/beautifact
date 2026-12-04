# A14 «Auto rebuilds a watched write»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A14 «Auto rebuilds a watched write»
  - 👉 **Do:** Run `bf build docs/login.md`, then `sed -i 's/15 min/30 min/' docs/login.md && hookw docs/login.md`.
  - 👀 **You should see:** no text printed for the agent, then `exit 0`.
    `grep -c '30 min' beautyfact/docs/docs/login.html` prints `2`.
