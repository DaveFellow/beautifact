#!/usr/bin/env bash
# E2: relative asset paths, paths outside the project, and history pages.
. "$(dirname "$0")/lib.sh"
mk_sources

build e2-base absent absent

# E2.1 Relative path is adjusted per page
build e2-rel '[{"href":"assets/theme.css","media":"print"},"./assets/start.js"]' absent
P="$(page e2-rel)"
echo "=== E2.1"
if has "$P" 'href="../../assets/theme.css"' && has "$P" 'media="print"' \
  && has "$P" 'src="../../assets/start.js"' && ! hasre "$P" '(href|src)="[^"]*\\'; then
  echo "PASS E2.1"
else
  echo "FAIL E2.1: a relative path was not adjusted for the page folder, or holds a backslash"
fi

# E2.2 Path outside the project is written with a warning
build e2-out '["../../shared/theme.css"]' absent
P="$(page e2-out)"
echo "=== E2.2"
if has "$P" 'href="../../../../shared/theme.css"' \
  && [ "$(added e2-base e2-out | wc -l)" = "1" ] && added e2-base e2-out | grep -q 'shared/theme.css'; then
  echo "PASS E2.2"
else
  echo "FAIL E2.2: the link is wrong, or the warning does not name ../../shared/theme.css"
fi

# E2.2b Path outside the project, one level up from the root (T3.4)
build e2-root '["../theme.css"]' absent
P="$(page e2-root)"
echo "=== E2.2b"
if has "$P" 'href="../../../theme.css"' && same_output e2-base e2-root; then
  echo "PASS E2.2b"
else
  echo "FAIL E2.2b: ../theme.css was not written as ../../../theme.css with no extra output"
fi

# E2.3 Relative path never becomes a scheme URL
build e2-scheme '["docs/https:evil.example/x.js"]' absent
P="$(page e2-scheme)"
echo "=== E2.3"
if hasre "$P" 'src="\.\.?/https:evil\.example/x\.js"' && ! has "$P" 'src="https:'; then
  echo "PASS E2.3"
else
  echo "FAIL E2.3: the path could be read as a scheme URL"
fi

# E2.4 History page reaches the same asset
build e2-hist '["assets/start.js"]' absent
(cd "$WORK/e2-hist" && node "$BIN" build docs/login.md) > "$WORK/e2-hist/out2.txt" 2>&1
H="$WORK/e2-hist/beautifact/history/docs/login.md/v0001.html"
P="$(page e2-hist)"
echo "=== E2.4"
if [ -f "$H" ] && has "$H" 'src="../../../assets/start.js"' && has "$P" 'src="../../assets/start.js"'; then
  echo "PASS E2.4"
else
  echo "FAIL E2.4: the history page or the docs page has the wrong asset path"
fi
