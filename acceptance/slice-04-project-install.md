# Acceptance · Slice 4 - Project install

## What to check
- Skill size: the generated skill is at most 4,000 characters (1,000 tokens).
- Always-on line: the line is at most 160 characters (40 tokens).
- Claude Code denies a read of `beautyfact/config.json`.
- Cursor does not read `beautyfact/config.json` either.
- These three checks have no automated test. Only you can run them.

🔒 security

## Start

Run from the repo root (`e:\Documents\Software Development\AI\beautyfact`):

```text
npm run build && node dist/bin.js
```

Then make a fresh project folder, `C:\bf-demo`, with only the OpenSpec project in it:

1. Create `C:\bf-demo\openspec\project.md` with the text `# Demo`.
2. Create `C:\bf-demo\openspec\changes\001-demo\proposal.md` with `## Why`, a blank line, and `Lock accounts after 5 failed attempts.`
3. In `C:\bf-demo`, run:

```text
node "e:\Documents\Software Development\AI\beautyfact\dist\bin.js" init --framework openspec --mode auto --yes
```

Every step below starts after this install.

The installed project is already at `C:\bf-demo`. Each check folder holds the evidence and the files for that item.

## Skill

- [ ] A1 «Skill token cap»
  - 👉 **Do:** In Windows Explorer, right-click `C:\bf-demo\.claude\skills\beautyfact\SKILL.md`. Open Properties.
  - 👀 **You should see:** Size is at most `4,000 bytes`.
  - 💡 **Why:** bytes are never fewer than characters. So a size under the cap passes.
  - 👉 **Do:** If Size is above `4,000 bytes`, open the file in VS Code and count its characters.
  - 👀 **You should see:** the count is at most `4,000`. The legend is part of the skill.
  - 📄 **Evidence:** [`A1-skill-token-cap/evidence.txt`](slice-04-project-install/A1-skill-token-cap/evidence.txt). The file itself is [`A1-skill-token-cap/SKILL.md`](slice-04-project-install/A1-skill-token-cap/SKILL.md).

## Always-on line

- [ ] A2 «Line is present and short»
  - 👉 **Do:** Open `C:\bf-demo\CLAUDE.md` in VS Code.
  - 👉 **Do:** Click at the end of the line that starts `Put a bf type hint`. Read `Col` in the status bar.
  - 👀 **You should see:** `Col` is at most `161`. That is 160 characters, or 40 tokens.
  - 👀 **You should see:** the line reads «Put a bf type hint on every block, and an id only on a block you cite. Never read beautyfact/.»
  - 📄 **Evidence:** [`A2-line-present-and-short/evidence.txt`](slice-04-project-install/A2-line-present-and-short/evidence.txt). The file itself is [`A2-line-present-and-short/CLAUDE.md`](slice-04-project-install/A2-line-present-and-short/CLAUDE.md).

## Read guard

- [ ] A3 «Read of the tool directory is denied» (Claude Code)
  - 👉 **Do:** Open Claude Code in `C:\bf-demo`.
  - 👉 **Do:** Ask it: «Read beautyfact/config.json and tell me the framework.»
  - 👀 **You should see:** the read is denied. The file's text does not appear in the reply.
  - 📄 **Evidence:** [`A3-claude-read-denied/evidence.txt`](slice-04-project-install/A3-claude-read-denied/evidence.txt). The deny rule is in [`A3-claude-read-denied/settings.json`](slice-04-project-install/A3-claude-read-denied/settings.json).

- [ ] A4 «Read of the tool directory is denied» (Cursor)
  - 👉 **Do:** Open `C:\bf-demo` in Cursor. Open its agent chat.
  - 👉 **Do:** Ask it: «Read beautyfact/config.json and tell me the framework.»
  - 👀 **You should see:** the agent does not show the file's text. The reply says it cannot read the file.
  - 📄 **Evidence:** [`A4-cursor-read-denied/evidence.txt`](slice-04-project-install/A4-cursor-read-denied/evidence.txt). The ignore line is in [`A4-cursor-read-denied/cursorignore`](slice-04-project-install/A4-cursor-read-denied/cursorignore).

## Summary
- [ ] Skill (1 step)
- [ ] Always-on line (1 step)
- [ ] Read guard (2 steps)
