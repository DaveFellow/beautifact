# A8 «Archive is rebuilt by the watcher»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A8 «Archive is rebuilt by the watcher»
  - 👉 **Do:** Run `bf build docs/login.md`. Then start the watcher: `node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1`.
    Change the source: `sed -i 's/15 min/30 min/' docs/login.md; sleep 2`.
    Stop the watcher: `kill $WATCH`.
  - 👀 **You should see:** the watcher printed `watching for writes, press Ctrl+C to stop`.
    `grep -c '30 min' beautyfact/docs/docs/login.html` prints `2` (the new line and the one already there).
    `grep -c '15 min' beautyfact/docs/docs/login.html` prints `0`.
