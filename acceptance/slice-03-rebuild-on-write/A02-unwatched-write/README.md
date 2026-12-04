# A2 «Unwatched write builds nothing»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A2 «Unwatched write builds nothing»
  - 👉 **Do:** Run `mkdir -p notes && printf '## Session timeout\n<!-- bf:sec x8r5 -->\n' > notes/todo.md && hookw notes/todo.md`.
  - 👀 **You should see:** no text printed, then `exit 0`.
    `ls beautyfact/docs` lists only `docs`: there is no page for `notes`.
