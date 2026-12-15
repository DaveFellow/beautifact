#!/usr/bin/env bash
# E1: asset tags and their attributes.
. "$(dirname "$0")/lib.sh"
mk_sources

build e1-base absent absent

# E1.1 String entries load a library
build e1-str '["https://cdn.example/theme.css","https://cdn.example/lib.js"]' absent
P="$(page e1-str)"
echo "=== E1.1"
if code0 e1-str && has "$P" 'href="https://cdn.example/theme.css"' \
  && has "$P" 'src="https://cdn.example/lib.js"' \
  && hasre "$P" '<link[^>]*rel="stylesheet"' && same_output e1-base e1-str; then
  echo "PASS E1.1"
else
  echo "FAIL E1.1: string entries did not give a stylesheet link and a module script with the same output as no assets"
fi

# E1.2 Object entry keeps its keys
build e1-obj '[{"src":"https://cdn.example/legacy.js","type":"text/javascript","defer":true},{"href":"https://cdn.example/inter.woff2","rel":"preload","as":"font","crossorigin":"anonymous","integrity":"sha384-abc","data-theme":"dark","aria-hidden":"true"}]' absent
P="$(page e1-obj)"
echo "=== E1.2"
if has "$P" 'type="text/javascript"' && hasre "$P" ' defer[ >]' \
  && has "$P" 'rel="preload"' && has "$P" 'data-theme="dark"' \
  && ! has "$P" 'type="module"' && ! has "$P" 'rel="stylesheet"'; then
  echo "PASS E1.2"
else
  echo "FAIL E1.2: object entry lost a key, or a default was added"
fi

# E1.2b Object entry keeps its keys: values are escaped (T2.5)
cat > "$WORK/esc.json" <<'EOF'
[{"src":"https://cdn.example/lib.js","data-x":"a\"><script>go()</script>","title":"Tom & 'Jerry' <b>"}]
EOF
build e1-esc "@$WORK/esc.json" absent
P="$(page e1-esc)"
echo "=== E1.2b"
if ! has "$P" '<script>go()' && has "$P" 'data-x="a&quot;' && ! has "$P" '<b>'; then
  echo "PASS E1.2b"
else
  echo "FAIL E1.2b: an attribute value was not escaped"
fi

# E1.3 Object entry fills a missing default
build e1-def '[{"src":"https://cdn.example/lib.js"},{"href":"https://cdn.example/theme.css"}]' absent
P="$(page e1-def)"
echo "=== E1.3"
if has "$P" 'type="module"' && has "$P" 'rel="stylesheet"' && has "$P" 'src="https://cdn.example/lib.js"'; then
  echo "PASS E1.3"
else
  echo "FAIL E1.3: a missing type or rel was not filled with its default"
fi

# E1.4 Odd attribute is written with a warning
build e1-odd '[{"src":"https://cdn.example/lib.js","rel":"preload"}]' absent
build e1-odd-base '[{"src":"https://cdn.example/lib.js"}]' absent
P="$(page e1-odd)"
echo "=== E1.4"
if has "$P" 'rel="preload"' && has "$P" 'type="module"' \
  && [ "$(added e1-odd-base e1-odd | wc -l)" = "1" ] && added e1-odd-base e1-odd | grep -q 'rel'; then
  echo "PASS E1.4"
else
  echo "FAIL E1.4: rel was not kept, or the warning line does not name rel"
fi
