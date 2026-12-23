# Decisions · install

Choices the AI made without asking. To change one, name its id.

- D1 «Known limit, the build is trusted»: `scripts/release.mjs` releases the package folder it is given, and does not check how that folder was built — building needs the development packages, so a compromised one could change `dist/`. Change it in `scripts/release.mjs` and the release workflow. (change 007, slice 1)
- D2 «Check that bf runs»: T1.4 runs `bf init --framework none --mode auto --agents claude --yes` before `bf legend` — without a project config, `bf legend` only reports that the config is missing. Change it in `tests/e2e/built-package-install.test.ts`. (change 007, slice 1)
- D3 «Release script input»: `node scripts/release.mjs <package folder>`, run from the checkout, reads the version from that folder's `package.json` and pushes to `origin` — the release job gets the checked package as a folder. Change it in `scripts/release.mjs`. Other options: read the root `package.json` (it could differ from the files released). (change 007, slice 1)
- D4 «Released versions»: they are read from the tags on `origin`, not from local tags — a CI checkout has no tags by default. Change it in `scripts/release.mjs`. Other options: local tags (they need a full fetch in the workflow). (change 007, slice 1)
- D5 «Tags that count»: only `vX.Y.Z` tags are releases, and any other tag is ignored — only `X.Y.Z` is ever released. Change it in `scripts/release.mjs`. (change 007, slice 1)
- D6 «An older released version»: `0.9.0` after `0.10.0` fails as a lower version, although `v0.9.0` exists — it is lower than the newest release. Change it in `scripts/release.mjs`. Other options: treat it as the same version (a mistaken downgrade would pass unnoticed). (change 007, slice 1)
- D7 «First dist commit»: it has no parent — `dist` then holds built files only, without the source history. Change it in `scripts/release.mjs`. Other options: start from `master` (installs download more history). (change 007, slice 1)
- D8 «Commit identity»: the script sets its own author, `github-actions[bot]` — a CI machine has no git identity. Change it in `scripts/release.mjs`. Other options: set it in the workflow (the script would fail elsewhere). (change 007, slice 1)
- D9 «Missing build»: `scripts/build-package.mjs` does not build, and fails when `dist/` is missing — the workflow builds first. Change it in `scripts/build-package.mjs`. Other options: build inside the script (it hides which step failed). (change 007, slice 1)
- D10 «Target folder with files in it»: `build-package.mjs` fails and writes nothing — a leftover file would otherwise ship. Change it in `scripts/build-package.mjs`. (change 007, slice 1)
- D11 «Version with leading zeros»: `01.0.0` is refused — npm versions don't allow leading zeros. Change it in `VERSION` in `scripts/release.mjs`. (change 007, slice 1)
- D12 «Commit email»: the GitHub Actions bot address — GitHub links the commit to its bot. Change it in `EMAIL` in `scripts/release.mjs`. (change 007, slice 1)
