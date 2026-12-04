# A11 «A burst of writes rebuilds once»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A11 «A burst of writes rebuilds once»
  - 👉 **Do:** Run `fresh`, then `bf build docs/login.md`. Start the watcher: `node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1`.
    Then run:
    ```
    for v in 1 2 3 4 5; do sed -i -E "s/[0-9]+ min/$v min/" docs/login.md; sleep 0.02; done
    sleep 2; kill $WATCH
    ```
  - 👀 **You should see:** `grep -c '5 min' beautyfact/docs/docs/login.html` prints `2`, and `grep -E '[1-4] min'` prints nothing.
    `ls beautyfact/history/docs/login.md/` lists only versions `v0001` and `v0002` (a `.md` and a `.html` each).
    `grep '5 min' beautyfact/history/docs/login.md/v0002.md` finds a line.
