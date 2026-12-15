#!/usr/bin/env bash
# E4: trusted sources and the Content-Security-Policy.
. "$(dirname "$0")/lib.sh"
mk_sources

build e4-base absent absent

# E4.1 Default trusts every source
build e4-def '["https://cdn.example/lib.js"]' absent
P="$(page e4-def)"
echo "=== E4.1"
if has "$P" 'src="https://cdn.example/lib.js"' && ! hasre "$P" 'http-equiv="Content-Security-Policy"' \
  && ! hasre "$P" 'Content-Security-Policy' ; then
  echo "PASS E4.1"
else
  echo "FAIL E4.1: a policy was written, or the asset is missing"
fi

# E4.2 Untrusted asset is skipped
build e4-untrusted '["https://unpkg.com/x/lib.js","https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"]' '["https://unpkg.com"]'
P="$(page e4-untrusted)"
echo "=== E4.2"
if has "$P" 'src="https://unpkg.com/x/lib.js"' && ! hasre "$P" 'cdn\.jsdelivr\.net' \
  && [ "$(added e4-base e4-untrusted | wc -l)" = "1" ] \
  && added e4-base e4-untrusted | grep -q 'cdn.jsdelivr.net/npm/mermaid' && code0 e4-untrusted; then
  echo "PASS E4.2"
else
  echo "FAIL E4.2: the untrusted asset was written, or no warning names it"
fi

# E4.3 Relative asset is always trusted
build e4-rel '["assets/start.js",{"href":"assets/theme.css"}]' '["https://cdn.jsdelivr.net"]'
P="$(page e4-rel)"
echo "=== E4.3"
if has "$P" 'src="../../assets/start.js"' && has "$P" 'href="../../assets/theme.css"' \
  && ! added e4-base e4-rel | grep -q 'assets/start.js\|assets/theme.css'; then
  echo "PASS E4.3"
else
  echo "FAIL E4.3: a relative asset was skipped or reported"
fi

# E4.4 Trusted sources that is not a list
build e4-str '["https://cdn.example/lib.js"]' '"https://cdn.jsdelivr.net"'
P="$(page e4-str)"
echo "=== E4.4"
if has "$P" 'src="https://cdn.example/lib.js"' && ! hasre "$P" 'Content-Security-Policy' \
  && [ "$(added e4-base e4-str | wc -l)" = "1" ] && added e4-base e4-str | grep -q 'W-.*https://cdn.jsdelivr.net'; then
  echo "PASS E4.4"
else
  echo "FAIL E4.4: the value was not written as one W- line, or a policy was written"
fi

# E4.5 Restrictive list becomes a policy
build e4-pol '["https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"]' '["https://cdn.jsdelivr.net"]'
P="$(page e4-pol)"
echo "=== E4.5"
if hasre "$P" 'http-equiv="Content-Security-Policy"' && has "$P" 'default-src' \
  && has "$P" 'https://cdn.jsdelivr.net' && has "$P" 'src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"'; then
  echo "PASS E4.5"
else
  echo "FAIL E4.5: the policy is missing, or it does not allow the trusted origin"
fi
