# A1 «Watched write rebuilds with no agent output»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A1 «Watched write rebuilds with no agent output»
  - 👉 **Do:** Run `hookw docs/login.md`.
  - 👀 **You should see:** no text printed, then `exit 0`.
    `ls beautyfact/docs/docs/login.html` shows the file.
    `cmp docs/login.md beautyfact/fixture-login.md.txt` prints nothing.
