# Tasks

## 1. Slice 1 · Template reader

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `themes` › «Templates read as a browser reads them»; `install` › «Ready-built package»
- **Depends on:** nothing
- **Rewrites in red:** `tests/e2e/built-package-install.test.ts`, where it expects beautifact as the only package

<!-- bf:steps -->
- [x] 1.1 Add `parse5` `8.1.1` to `dependencies`
- [x] 1.2 Replace the tag scanner in `src/template.ts`, and keep the page bytes of both shipped themes
- [x] 1.3 Update the package and install tests, `INSTALL.md`, and `README.md` where they say nothing else is installed

## 2. Slice 2 · Value safety

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `themes` › «Values inside CSS»; `themes` › «Fixed URL scheme»; `themes` › «Values stay values»
- **Depends on:** slice 1

<!-- bf:steps -->
- [x] 2.1 Check values inside `style` attributes and `style` elements
- [x] 2.2 Report a literal `:` after a placeholder that starts a URL
- [x] 2.3 Add the `fast-check` test, and fix what it finds
- [x] 2.4 Refuse a placeholder inside a script or data URL that the template writes

## 3. Slice 3 · Page output

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `parser` › «Page size limit»; `parser` › «Deep nesting builds in time»; `themes` › «Page shell»
- **Depends on:** slice 1
- **Rewrites in red:** the page shell tests that accept a shell script before the head items of the build

<!-- bf:steps -->
- [x] 3.1 Collect the page in one array with a running size
- [x] 3.2 Stop at the page size limit
- [x] 3.3 Put the head items of the build before an early shell script

## 4. Slice 4 · Asset policy

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `config` › «Trusted sources»
- **Depends on:** nothing
- **Rewrites in red:** 003-S02 T6.1, T6.2, T6.4, T6.5, T6.6, and T8.7, and 004-S02 T3.1, T3.3, T3.4, and T3.5, which expect a policy with one directive

<!-- bf:steps -->
- [x] 4.1 Check `imagesrcset` against `trustedSources`
- [x] 4.2 Add `form-action` and `base-uri` to the policy

## 5. Slice 5 · History limit

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `parser` › «History limit»
- **Depends on:** nothing
- **Rewrites in red:** the tests that pin the exact text of a new config

<!-- bf:steps -->
- [x] 5.1 Read `history` from the config, and write 15 in a new one
- [x] 5.2 Delete the versions above the limit after a save
- [x] 5.3 Take the next number from the highest version, and sort versions by number

## 6. Slice 6 · Server safety

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `serve` › «Pages closed to scripts»; `serve` › «Safe file reads»; `parser` › «Failed link check»
- **Depends on:** nothing

<!-- bf:steps -->
- [x] 6.1 Refuse pages and tool files that a script or a frame asks for
- [x] 6.2 Check each file again after opening it
- [x] 6.3 Send the two headers on every response
- [x] 6.4 Treat a failed link check as blocked

## 7. Slice 7 · Clean addresses

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `serve` › «Clean addresses»; `themes` › «Distinct file names in the side menu»
- **Depends on:** slice 6
- **Carries over:** from slice 6, «Clean address follows the same rule», which needs `route` (plan T6.1 and T6.2 of slice 7)

<!-- bf:steps -->
- [x] 7.1 Read `route` from the config
- [x] 7.2 Serve the clean addresses, redirect the old ones, and rename the taken ones
- [x] 7.3 Give files with the same short name distinct names in the `webawesome` side menu

## 8. Slice 8 · Safe install

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `wizard` › «Safe init writes»; `wizard` › «Limits on piped answers»; `agent` › «Unreadable lock»
- **Depends on:** nothing

<!-- bf:steps -->
- [x] 8.1 Check the real path after opening and before deleting
- [x] 8.2 Parse an edited settings file before writing it
- [x] 8.3 Add the junction test
- [x] 8.4 Read piped answers line by line, with both limits
- [x] 8.5 Run without a lock that cannot be read

## 9. Slice 9 · Show and patch

<!-- bf:meta -->
- **Status:** accepted
- **Delivers:** `parser` › «Show command»; `parser` › «Patch command»; `parser` › «Paths stay in the project»
- **Depends on:** nothing
- **Rewrites in red:** the tests that pin the exact usage line

<!-- bf:steps -->
- [x] 9.1 Find the source range of a block by its id
- [x] 9.2 Add `bf show` and `bf patch` to the command line and the usage line
- [x] 9.3 Build the page after a patch
- [x] 9.4 Describe both commands in `README.md`

## 10. Slice 10 · Skills and hooks

<!-- bf:meta -->
- **Status:** in progress
- **Delivers:** `agent` › «Main skill»; `agent` › «Themes skill»; `agent` › «Theme descriptions»; `agent` › «Project copy in hooks»; `wizard` › «Leftover skills»
- **Depends on:** slices 8 and 9
- **Rewrites in red:** the skill cap tests 006-S02 T1.5 and 004-S07 T5.6, the tests that pin `npx --no-install bf`, and the tests that pin the relative Claude Code hook command

<!-- bf:steps -->
- [x] 10.1 Add the standard shapes, the description rule, and the two commands to the main skill, and shorten what they repeat
- [x] 10.2 Add the handler rule to the themes skill
- [x] 10.3 Cut and clean the theme descriptions
- [x] 10.4 Write the hook command with the path of the project copy, and update old hooks
- [x] 10.5 Name the leftover skills
- [x] 10.6 Update `specs.md` for the whole change, and remove its items from `backlog/BACKLOG.md`
- [x] 10.7 Anchor the Claude Code hook to `CLAUDE_PROJECT_DIR`, make `bf hook` use it as the root, update the relative hooks, and update `specs.md`
- [x] 10.8 Read `installDir` from the config, remove the upward search, and update `specs.md` (RF-30 and the config keys)
- [ ] 10.9 Make `installDir` name the beautifact folder itself, and update `specs.md` (RF-13 and RF-30)
