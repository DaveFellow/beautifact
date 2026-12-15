#!/usr/bin/env bash
# E3: skipped entries, odd file endings, and the offline build.
. "$(dirname "$0")/lib.sh"
mk_sources

build e3-base absent absent

# E3.1 Entry with both src and href is skipped
build e3-both '["https://cdn.example/theme.css",{"src":"https://cdn.example/a.js","href":"https://cdn.example/a.css"},"https://cdn.example/lib.js"]' absent
P="$(page e3-both)"
echo "=== E3.1"
if has "$P" 'href="https://cdn.example/theme.css"' && has "$P" 'src="https://cdn.example/lib.js"' \
  && ! hasre "$P" 'a\.js|a\.css' && [ "$(added e3-base e3-both | wc -l)" = "1" ] \
  && added e3-base e3-both | grep -q 'config.json' && code0 e3-both; then
  echo "PASS E3.1"
else
  echo "FAIL E3.1: the bad object was not skipped with one config report line"
fi

# E3.2 Path with whitespace or a control character is skipped
build e3-ws '["https://cdn.example/theme.css","assets/my theme.css","\u0009//cdn.example/lib.js","https://cdn.example/app.js"]' absent
P="$(page e3-ws)"
echo "=== E3.2"
if has "$P" 'href="https://cdn.example/theme.css"' && has "$P" 'src="https://cdn.example/app.js"' \
  && ! hasre "$P" 'my theme|//cdn\.example/lib\.js' && [ "$(added e3-base e3-ws | wc -l)" = "2" ] && code0 e3-ws; then
  echo "PASS E3.2"
else
  echo "FAIL E3.2: a bad path was written, or the two report lines are missing"
fi

# E3.3 Keys that differ only in case are skipped
build e3-case '["https://cdn.example/theme.css",{"src":"assets/start.js","SRC":"https://cdn.example/lib.js"},"https://cdn.example/app.js"]' absent
P="$(page e3-case)"
echo "=== E3.3"
if has "$P" 'src="https://cdn.example/app.js"' && ! hasre "$P" 'start\.js|lib\.js' \
  && [ "$(added e3-base e3-case | wc -l)" = "1" ] && added e3-base e3-case | grep -q 'config.json'; then
  echo "PASS E3.3"
else
  echo "FAIL E3.3: the case-only duplicate was written, or no config report line"
fi

# E3.4 Odd file ending is written with a warning
build e3-ending '["https://cdn.example/inter.woff2"]' absent
P="$(page e3-ending)"
echo "=== E3.4"
if has "$P" 'src="https://cdn.example/inter.woff2"' && has "$P" 'type="module"' \
  && [ "$(added e3-base e3-ending | wc -l)" = "1" ] && added e3-base e3-ending | grep -q 'object'; then
  echo "PASS E3.4"
else
  echo "FAIL E3.4: the asset was not written, or the warning does not suggest an object entry"
fi

# E3.5 Protocol-relative link stays text
build e3-pr '["https://cdn.example/lib.js"]' absent "$SRC_LINK"
P="$(page e3-pr)"
echo "=== E3.5"
if ! hasre "$P" '(href|src)="//' && has "$P" 'See x.' \
  && added e3-base e3-pr | grep -q '//host/path'; then
  echo "PASS E3.5"
else
  echo "FAIL E3.5: the // link became a link, or no warning names //host/path"
fi

# E3.6 Assets are not fetched by the build
build e3-net '["https://cdn.example/lib.js","https://cdn.example/theme.css","assets/start.js"]' absent
echo "=== E3.6"
P="$(page e3-net)"
if code0 e3-net && has "$P" 'src="https://cdn.example/lib.js"'; then
  echo "PASS E3.6"
else
  echo "FAIL E3.6: the build failed or the script tag for the URL is missing"
fi

# E3.6b Assets are not fetched: the files do not change the page (T7.2)
build e3-f1 '["assets/start.js","assets/theme.css"]' absent
mkdir -p "$WORK/e3-f1/beautifact/assets"
printf 'globalThis.bfRan = 1\n' > "$WORK/e3-f1/beautifact/assets/start.js"
printf 'body{color:red}\n' > "$WORK/e3-f1/beautifact/assets/theme.css"
(cd "$WORK/e3-f1" && node "$BIN" build docs/login.md) > "$WORK/e3-f1/out2.txt" 2>&1
build e3-f2 '["assets/start.js","assets/theme.css"]' absent
echo "=== E3.6b"
if cmp -s "$(page e3-f1)" "$(page e3-f2)" && ! grep -q 'bfRan\|color:red' "$(page e3-f1)"; then
  echo "PASS E3.6b"
else
  echo "FAIL E3.6b: the page changed when the asset files existed"
fi

# E3.7 A URL inside a diagram is not fetched
build e3-dg absent absent "$SRC_DIAG"
P="$(page e3-dg)"
echo "=== E3.7"
if code0 e3-dg && has "$P" 'https://example.com/x.png'; then
  echo "PASS E3.7"
else
  echo "FAIL E3.7: the diagram image URL is missing from the page or the build failed"
fi
