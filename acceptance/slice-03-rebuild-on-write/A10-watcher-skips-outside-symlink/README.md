# A10 «Watcher skips a symlink that leaves the project»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A10 «Watcher skips a symlink that leaves the project»
  - 👉 **Do:** Run:
    ```
    fresh
    OUT="$(dirname "$PROJ")/outside.md"
    printf '## Outside\n<!-- bf:sec q9z1 -->\n' > "$OUT"
    node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1
    ln -s "$OUT" docs/outside.md
    printf '\n' >> docs/outside.md; sleep 2
    sed -i 's/15 min/45 min/' docs/login.md; sleep 2
    kill $WATCH
    ```
  - 👀 **You should see:** one warning, `W-symlink "docs/outside.md" resolves outside the project root, so it is skipped`.
    `ls beautyfact/docs/docs/outside.html` fails, and `grep -r q9z1 beautyfact` finds nothing.
    `cat beautyfact/build.log` shows that warning once.
    `grep -c '45 min' beautyfact/docs/docs/login.html` prints `1`.
