# Acceptance · 007 Faster install · Slice 2 «Checks and install guide»
<!-- bf:sec -->

## What to check
<!-- bf:note/check -->

- Your next push to `master` publishes `0.1.0` if the Linux and Windows checks pass.
- W1 is the only manual walk, because the *«Install check»* workflow has never run on GitHub.
- The new install commands use the `dist` branch, so they work only after that first release.
- npm 12 itself did not run on this machine. The local runs used npm `11.19.1`, and W1 covers npm 12.
- The manual install in `README.md` has no `.npmrc` step, so it should fail on npm 12.

## Start
<!-- bf:sec -->

<!-- bf:code/terminal $title:"Project folder, PowerShell" -->
```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «First release on GitHub»
<!-- bf:sec -->

🧰 **Setup, once:** accept this slice, then push `master` to GitHub. Open the *«Actions»* tab of the repository.

### W1.1 «Required check fails»
<!-- bf:ac/walk -->

- 👉 **Do:** open the newest *«Install check»* run while it works.
- 👀 **You should see:** `release` waits until `package` and all eight `check` jobs are green.

### W1.2 «macOS is not available»
<!-- bf:ac/walk -->

- 👉 **Do:** look at the three `check-macos` jobs in the same run.
- 👀 **You should see:** `release` starts without waiting for them.

### W1.3 «Install on npm 12»
<!-- bf:ac/walk -->

- 👉 **Do:** open the log of the two `check` jobs whose name has `global-npm`, and find `$ npm --version`.
- 👀 **You should see:** a version that starts with `12`, and `The install works on` at the end.

### W1.4 «First release»
<!-- bf:ac/walk -->

- 👉 **Do:** open the branch list and the tag list of the repository.
- 👀 **You should see:** the branch `dist` and the tag `v0.1.0`, both on the same commit.

## Built-tool sample
<!-- bf:sec -->

The runs used a temporary folder, the built package, and local git repositories.

### S1 «Install check on the built package»
<!-- bf:sec -->

👉 **Ran:** `node scripts/check-install.mjs <temp>/pkg`

<!-- bf:code/output $title:"CLI output, shortened. Exit code 0" -->
```text
$ npm install --save-dev "git+file:///<temp>/beautifact-dist-iC2aqv#dist"
added 1 package in 3s
ok: bf runs after the install
ok: the hook builds the page
$ npm ci
added 1 package, and audited 2 packages in 1s
The install works on win32.
```

🔁 **Rerun it yourself:**

<!-- bf:code/terminal $title:"Project folder, PowerShell" -->
```powershell
$p = "$env:TEMP\bf-pkg-$(Get-Random)"; node scripts/build-package.mjs $p; if ($LASTEXITCODE -eq 0) { node scripts/check-install.mjs $p }
```

### S2 «Package that does not start»
<!-- bf:sec -->

👉 **Ran:** the same check, on a package whose `dist/bin.js` throws an error.

<!-- bf:code/output $title:"CLI output, shortened. Exit code 1" -->
```text
Error: bf runs after the install
```

On GitHub, this exit code fails the `check` job, so `release` does not start.

### S3 «Update and exact release»
<!-- bf:sec -->

👉 **Ran:** `scripts/release.mjs` for `0.1.0` and `0.2.0`, and the install commands against that local repository.

<!-- bf:code/output $title:"CLI output, and the installed version after each install" -->
```text
Released 0.1.0.
#dist     added 1 package in 3s                       installed: 0.1.0
Released 0.2.0.
#dist     changed 1 package, and audited 2 packages   installed: 0.2.0
#v0.1.0   added 1 package in 3s                       installed: 0.1.0
```

### S4 «The .npmrc command»
<!-- bf:sec -->

👉 **Ran:** the `node -e` command from step 3 of `INSTALL.md`, on two `.npmrc` files.

<!-- bf:code/output $title:"The .npmrc file after each run. Exit code 0 both times" -->
```text
Before: save-exact=true     After: save-exact=true, then allow-git=root
Before: allow-git=none      After: allow-git=none
```

## Proven by locked tests
<!-- bf:sec -->

- 🔵 «Required check fails»: T1.1 to T1.8. T1.6, T1.7, and T1.8 also cover 🔒 security.
- 🔵 «macOS is not available»: T1.9, T1.10
- 🔵 «Newest release»: T2.1, T2.2, T2.3
- 🔵 «Exact release»: T2.4
- 🟣 «Install on npm 12»: T2.5, T2.6
- 🔵 «Existing npm settings»: T2.7, T2.8, T2.9, T2.10
- 🔵 «Git packages already allowed»: T2.11
- 🔒 «Git packages blocked on purpose»: T2.12, T2.13

<!-- bf:code/terminal $title:"Project folder, PowerShell" -->
```powershell
npx.cmd vitest run tests/release/install-workflow.test.ts tests/release/install-guide.test.ts tests/release/check-install-broken-package.test.ts tests/e2e/check-install.test.ts
```

## Summary
<!-- bf:steps/signoff -->

- [ ] *«Checks before a release»* (S1, S2, and W1 after your push)
- [ ] *«Install guide»* (S3, S4)
