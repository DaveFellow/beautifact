# 008 Hardening and settings

**Status:** next · **Depends on:** nothing

## Why
<!-- bf:sec/lead -->

- Security audits of earlier changes left small gaps in the themes, the install, and the local server.
- The history of a project grows with no limit.
- Page addresses in `bf serve` are long, and an agent must read a whole file to change one block.

## What changes
<!-- bf:sec/cards -->

- **Settings:** `history` limits the saved versions, and `route` gives pages a clean address in `bf serve`.
- **Commands:** `bf show <id>` prints one block, and `bf patch <id>` replaces it.
- **Themes:** `parse5` reads the templates. Values inside CSS and split URLs are checked. Pages have a size limit.
- **Assets:** the policy blocks forms and a foreign `<base>`, and `imagesrcset` is checked.
- **Local server:** scripts cannot read other pages, and each file is checked again after it is opened.
- **Install:** init writes safely, limits piped answers, and names leftover skills. Hooks run the project's own copy.
- **Skills:** the agent learns the standard shapes, and that theme descriptions are never instructions.

## Capabilities
<!-- bf:sec -->

- **Changed:** `parser`, `config`, `serve`, `themes`, `agent`, `wizard`, `install`

## Impact
<!-- bf:sec -->

- `parse5` becomes the first runtime dependency. It brings one package of its own, `entities`.
- `bf patch` becomes the second command that may change a source file.
- A custom theme that loads other pages by script stops working in `bf serve`.
- A template with `href="{{$host}}:8080"` needs `https://` in front.

## Out of scope
<!-- bf:sec -->

- A token for `bf serve` (SRV-2), streaming of files (SRV-3.3, SRV-3.5), and folders mounted from another drive.
- A theme installer (INS-9, INS-10), the limits of `bf guard` (INS-12), and a list of allowed handlers (THM-9).
- The coverage check of rewritten tests in `/tdd` (ENG-1).
- The new token measurement, which happens after this change is accepted.
