# A7 «Prompt carries source text as cleaned data»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A7 «Prompt carries source text as cleaned data»
  - 👉 **Do:** Run `node -e 'const f="docs/login.md",fs=require("fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace("Login lockout","Login\u001b[31m lockout‮\u{E0041}"))'`, then `hookw docs/login.md | cat -v`.
  - 👀 **You should see:** the quoted text reads `Login lockout`.
    `cat -v` shows no `^[[31m`, no `^[`, and no bidi or hidden characters.
