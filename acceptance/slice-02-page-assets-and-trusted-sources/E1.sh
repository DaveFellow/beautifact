#!/usr/bin/env bash
set -u
cd "$WORK" || exit 1
BIN="$REPO/dist/bin.js"
if [ ! -f "$BIN" ]; then
  echo "FAIL E1: $BIN is missing, so the start command was not run"
  exit 1
fi
mkdir -p docs specs/auth beautifact

printf '## Login\n\n<!-- bf:sec m4q1 -->\nUsers sign in with email.\n' > docs/login.md
printf '## A\n\n<!-- bf:sec a1b2 -->\nFirst version.\n' > a.md
printf '## Links\n\n<!-- bf:sec p1q2 -->\nSee [x](//host/path).\n' > docs/links.md
printf '## Diagram\n\n<!-- bf:diagram d3k8 -->\n<svg viewBox="0 0 10 10"><image href="https://example.com/x.png" width="10" height="10"/></svg>\n' > docs/diagram.md

# Writes beautifact/config.json with the default types, plus the extra lines given as $1.
set_config() {
  {
    printf '{\n  "mode": "auto",\n  "practice": ["must-task", "task-done-when", "removed-reason"],\n  "watch": [],\n'
    printf '  "types": {\n'
    printf '    "req": {"tag": "article", "class": ["card"], "mods": ["wide", "warn", "must", "should", "could", "wont"], "variants": {"card": {"events": [{"name": "openModal", "on": "click", "call": "button.open"}], "children": {"button": {"tag": "button", "functions": ["open"]}}}}},\n'
    printf '    "ac": {"tag": "dl", "fields": ["given", "when", "then", "and", "but"]},\n'
    printf '    "sec": {"tag": "section"},\n    "steps": {"tag": "ol"},\n    "diagram": {"tag": "figure"}\n  }'
    if [ -n "${1:-}" ]; then printf ',\n%s' "$1"; fi
    printf '\n}\n'
  } > beautifact/config.json
}

# Runs the built tool on the given sources. Output goes to out.txt, the exit code to RC.
run_build() {
  node "$BIN" build "$@" > out.txt 2>&1
  RC=$?
}

# Keeps one tag per line for every link and script tag in a page,
# except the page's own index script (id="bf-index"), which is not an asset.
tags() {
  grep -oE '<(link|script)[^>]*>' "$1" | grep -vF 'id="bf-index"' > tags.txt || true
}

ck() {
  if [ "$2" -eq 0 ]; then
    echo "PASS $1"
  else
    echo "FAIL $1: $3"
  fi
}

PAGE=beautifact/docs/docs/login.html

echo "=== E1.1"
set_config '  "assets": ["https://cdn.example/theme.css", "https://cdn.example/lib.js"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && [ "$(wc -l < tags.txt | tr -d ' ')" -eq 2 ] \
  && grep 'theme.css' tags.txt | grep -qF 'rel="stylesheet"' \
  && grep 'lib.js' tags.txt | grep -qF 'type="module"'
ck E1.1 $? "exit $RC, tags: $(tr '\n' ' ' < tags.txt)"

echo "=== E1.2"
set_config '  "assets": [{"src": "https://cdn.example/legacy.js", "type": "text/javascript", "defer": true}]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'type="text/javascript"' tags.txt \
  && grep -qw 'defer' tags.txt && ! grep -qF 'type="module"' tags.txt
ck E1.2 $? "tags: $(tr '\n' ' ' < tags.txt)"

echo "=== E1.3"
set_config '  "assets": [{"src": "https://cdn.example/lib.js"}, {"href": "https://cdn.example/theme.css"}]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep 'lib.js' tags.txt | grep -qF 'type="module"' \
  && grep 'theme.css' tags.txt | grep -qF 'rel="stylesheet"'
ck E1.3 $? "tags: $(tr '\n' ' ' < tags.txt)"

echo "=== E1.4"
set_config '  "assets": ["assets/start.js"]'
run_build a.md
tags beautifact/docs/a.html
[ "$RC" -eq 0 ] && grep -qF 'src="../assets/start.js"' tags.txt \
  && grep -qF 'src="../../assets/start.js"' beautifact/history/a.md/v0001.html
ck E1.4 $? "docs and history pages do not both hold their own relative path"

echo "=== E1.5"
set_config '  "assets": ["docs/https:evil.example/x.js"]'
run_build a.md
tags beautifact/docs/a.html
[ "$RC" -eq 0 ] && grep -qF 'src="./https:evil.example/x.js"' tags.txt \
  && ! grep -qE 'src="https:' beautifact/docs/a.html
ck E1.5 $? "tags: $(tr '\n' ' ' < tags.txt)"

echo "=== E1.6"
set_config '  "assets": ["https://cdn.example/theme.css", {"src": "https://cdn.example/a.js", "href": "https://cdn.example/a.css"}, "https://cdn.example/lib.js"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && [ "$(wc -l < tags.txt | tr -d ' ')" -eq 2 ] \
  && grep -q 'beautifact/config.json' out.txt && ! grep -qE 'a\.js|a\.css' tags.txt
ck E1.6 $? "tags: $(tr '\n' ' ' < tags.txt), output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.7"
set_config '  "assets": ["https://cdn.example/theme.css", "assets/my theme.css", "\u0009//cdn.example/lib.js", "https://cdn.example/app.js"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && [ "$(grep -c 'beautifact/config.json' out.txt)" -eq 2 ] \
  && [ "$(wc -l < tags.txt | tr -d ' ')" -eq 2 ] && grep -qF 'theme.css' tags.txt && grep -qF 'app.js' tags.txt
ck E1.7 $? "output: $(head -n 4 out.txt | tr '\n' ' ')"

echo "=== E1.8"
set_config '  "assets": ["https://cdn.example/theme.css", {"src": "assets/start.js", "SRC": "https://cdn.example/lib.js"}, "https://cdn.example/app.js"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -q 'beautifact/config.json' out.txt \
  && [ "$(wc -l < tags.txt | tr -d ' ')" -eq 2 ] && ! grep -qE 'start\.js|lib\.js' tags.txt
ck E1.8 $? "tags: $(tr '\n' ' ' < tags.txt)"

echo "=== E1.9"
set_config '  "assets": [{"src": "https://cdn.example/lib.js", "rel": "preload"}]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep 'lib.js' tags.txt | grep -qF 'rel="preload"' \
  && grep '^W-' out.txt | grep -qF 'rel'
ck E1.9 $? "output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.10"
set_config '  "assets": ["https://cdn.example/inter.woff2"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'src="https://cdn.example/inter.woff2"' tags.txt \
  && grep '^W-' out.txt | grep -qF 'object'
ck E1.10 $? "output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.11"
set_config '  "assets": ["../../shared/theme.css"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'href="../../../../shared/theme.css"' tags.txt \
  && grep '^W-' out.txt | grep -qF 'leaves the project root'
ck E1.11 $? "tags: $(tr '\n' ' ' < tags.txt), output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.12"
set_config '  "assets": ["https://cdn.example/lib.js"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'src="https://cdn.example/lib.js"' tags.txt \
  && ! grep -qi 'Content-Security-Policy' "$PAGE"
ck E1.12 $? "a policy was written, or the script is missing"

echo "=== E1.13"
set_config '  "trustedSources": ["https://unpkg.com"],
  "assets": ["https://unpkg.com/x/lib.js", "https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'https://unpkg.com/x/lib.js' tags.txt \
  && ! grep -q 'cdn.jsdelivr.net' "$PAGE" \
  && grep '^W-' out.txt | grep -qF 'https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs'
ck E1.13 $? "output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.14"
set_config '  "trustedSources": ["https://cdn.jsdelivr.net"],
  "assets": ["https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"]'
run_build docs/login.md
META=$(grep -oE '<meta[^>]*>' "$PAGE" | grep -i 'Content-Security-Policy')
[ "$RC" -eq 0 ] && [ -n "$META" ] && echo "$META" | grep -qF 'default-src' \
  && echo "$META" | grep -qF 'https://cdn.jsdelivr.net'
ck E1.14 $? "policy: $META"

echo "=== E1.15"
set_config '  "trustedSources": ["https://cdn.jsdelivr.net"],
  "assets": ["assets/start.js", {"href": "assets/theme.css"}]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'src="../../assets/start.js"' tags.txt \
  && grep -qF 'href="../../assets/theme.css"' tags.txt \
  && ! grep -qE 'start\.js|theme\.css' out.txt
ck E1.15 $? "tags: $(tr '\n' ' ' < tags.txt)"

echo "=== E1.16"
set_config '  "trustedSources": "https://cdn.jsdelivr.net",
  "assets": ["https://unpkg.com/x/lib.js", "https://cdn.jsdelivr.net/x/theme.css"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && [ "$(wc -l < tags.txt | tr -d ' ')" -eq 2 ] \
  && grep '^W-' out.txt | grep -qF 'https://cdn.jsdelivr.net' \
  && ! grep -qi 'Content-Security-Policy' "$PAGE"
ck E1.16 $? "output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.17"
LIST=$(seq 1 1001 | sed 's#.*#"https://cdn.example/a&.js"#' | paste -sd, -)
set_config "  \"assets\": [$LIST]"
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && [ "$(wc -l < tags.txt | tr -d ' ')" -eq 1000 ] \
  && ! grep -qF 'a1001.js' tags.txt && grep -q 'beautifact/config.json' out.txt
ck E1.17 $? "tags: $(wc -l < tags.txt | tr -d ' '), output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.18"
set_config '  "assets": ["https://cdn.example/lib.js"]'
run_build docs/links.md
tags beautifact/docs/docs/links.html
[ "$RC" -eq 0 ] && ! grep -qE '(href|src)="//' beautifact/docs/docs/links.html \
  && grep -qF 'See x.' beautifact/docs/docs/links.html \
  && grep '^W-' out.txt | grep -qF '//host/path'
ck E1.18 $? "output: $(head -n 3 out.txt | tr '\n' ' ')"

echo "=== E1.19"
set_config ''
cp docs/diagram.md before.md
run_build docs/diagram.md
[ "$RC" -eq 0 ] && cmp -s before.md docs/diagram.md \
  && grep -qF 'href="https://example.com/x.png"' beautifact/docs/docs/diagram.html
ck E1.19 $? "the source changed, or the live image is missing"

echo "=== E1.20"
set_config '  "assets": ["https://cdn.example/lib.js", "https://cdn.example/theme.css", "assets/start.js"]'
run_build docs/login.md
tags "$PAGE"
[ "$RC" -eq 0 ] && grep -qF 'src="https://cdn.example/lib.js"' tags.txt
ck E1.20 $? "exit $RC, tags: $(tr '\n' ' ' < tags.txt)"
