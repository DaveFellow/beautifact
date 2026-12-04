# A9 «Watcher ignores the tool directory»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A9 «Watcher ignores the tool directory»
  - 👉 **Do:** Start the watcher: `node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1`.
    Create the file: `printf '## Session timeout\n<!-- bf:sec x8r5 -->\n' > beautyfact/notes.md; sleep 2; kill $WATCH`.
  - 👀 **You should see:** `ls beautyfact/docs/beautyfact` fails, because that folder does not exist.
    `find beautyfact -name 'notes*'` lists only `beautyfact/notes.md`.
