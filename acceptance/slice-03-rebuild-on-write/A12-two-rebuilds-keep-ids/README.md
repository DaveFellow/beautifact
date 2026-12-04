# A12 «Two rebuilds at once keep both ids»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A12 «Two rebuilds at once keep both ids»
  - 👉 **Do:** Run:
    ```
    for n in 1 2 3 4 5 6 7 8; do printf '### Requirement: Rule %s\n<!-- bf:req -->\n' "$n" > docs/f$n.md; done
    pids=""
    for n in 1 2 3 4 5 6 7 8; do bf identify docs/f$n.md & pids="$pids $!"; done
    for p in $pids; do wait $p; echo "exit $?"; done
    ```
  - 👀 **You should see:** eight `exit 0` lines.
    `grep -h 'bf:req' docs/f*.md` shows eight different ids.
    `cat beautyfact/ids.json` lists all eight ids.
