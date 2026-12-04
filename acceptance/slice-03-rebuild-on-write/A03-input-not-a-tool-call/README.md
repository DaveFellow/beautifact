# A3 «Hook input that is not a tool call builds nothing»

## Run

From this folder:

```
./run.sh
```

The script writes `evidence.txt` here.

## By hand

First paste the «Start» block of [the checklist](../../slice-03-rebuild-on-write.md).

- [ ] A3 «Hook input that is not a tool call builds nothing»
  - 👉 **Do:** Run each line, one at a time:
    ```
    printf '' | bf hook; echo "exit $?"
    printf 'not json' | bf hook; echo "exit $?"
    printf '%s' '{"tool_name":"Write"' | bf hook; echo "exit $?"
    printf '%s' '{"hello":1}' | bf hook; echo "exit $?"
    printf '%s' "{\"hook_event_name\":\"PostToolUse\",\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$PROJ/docs/login.md\"}}" | bf hook; echo "exit $?"
    ```
  - 👀 **You should see:** each line prints no text and ends with `exit 0`.
    No new file appears under `beautyfact/`.
