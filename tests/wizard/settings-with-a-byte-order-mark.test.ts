import { describe, expect, it } from 'vitest';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  countOf,
  DENY_RULES,
  FRESH_INSTALL,
  linesNaming,
  makeRoot,
  onlyInserted,
  OPENSPEC_PROJECT,
  runBfIn,
} from '../support/install.js';

const SETTINGS = '.claude/settings.json';
const BOM = Buffer.from([0xef, 0xbb, 0xbf]);

function parseWithoutBom(bytes: Buffer | undefined): unknown {
  if (bytes === undefined) return undefined;
  const body = bytes.subarray(0, BOM.length).equals(BOM) ? bytes.subarray(BOM.length) : bytes;
  try {
    return JSON.parse(body.toString('utf8')) as unknown;
  } catch {
    return undefined;
  }
}

describe('Settings file that starts with a byte order mark', () => {
  it('001-S04-T15.2 «Init keeps what a settings file already holds»', async () => {
    // Test 001-S04-T15.2 «Init keeps what a settings file already holds»: the file still starts with `EF BB BF`, and all old bytes appear in their old order. Without the BOM it parses as JSON. `permissions.allow` is `["Bash(npm test)"]`. `permissions.deny` holds each of the five deny rules exactly once. `hooks.PostToolUse` holds the Claude Code hook entry exactly once. No `W-init` line names `.claude/settings.json`. Exit code 0.
    const old = Buffer.concat([BOM, Buffer.from('{"permissions": {"allow": ["Bash(npm test)"]}}\n', 'utf8')]);
    const { root } = makeRoot(OPENSPEC_PROJECT);
    root.write(SETTINGS, old);

    const run = await runBfIn(root, FRESH_INSTALL);

    const now = root.bytes(SETTINGS);
    const settings = parseWithoutBom(now);
    expect(now?.subarray(0, BOM.length).equals(BOM), `${SETTINGS} starts with EF BB BF`).toBe(true);
    expect(onlyInserted(old, now), 'old bytes stay in order').toBe(true);
    expect(settings, `${SETTINGS} parses as JSON without the BOM`).toBeDefined();
    expect(at(settings, 'permissions', 'allow'), 'permissions.allow').toEqual(['Bash(npm test)']);
    for (const rule of DENY_RULES) expect(countOf(at(settings, 'permissions', 'deny'), rule), `deny holds ${rule}`).toBe(1);
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'PostToolUse holds the Claude Code hook entry').toBe(1);
    expect(linesNaming(run, SETTINGS).filter((line) => line.startsWith('W-init')), `W-init lines naming ${SETTINGS}`).toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });
});
