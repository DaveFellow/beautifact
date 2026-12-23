import { describe, expect, it } from 'vitest';
import {
  at,
  countOf,
  DENY_RULES,
  FRESH_INSTALL,
  LINE,
  linesOf,
  listTree,
  makeRoot,
  onlyInserted,
  readJson,
  runBfIn,
} from '../support/install.js';
import type { Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';
import { tokenCount } from '../support/tokens.js';

const SETTINGS = '.claude/settings.json';
const IGNORE = '.cursorignore';
const OLD_RULE = 'Read(./beautifact/**)';

async function install(root: Project): Promise<SplitRun> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
  return run;
}

function denyList(root: Project): string[] {
  const deny = at(readJson(root, SETTINGS), 'permissions', 'deny');
  expect(Array.isArray(deny), 'permissions.deny is a list').toBe(true);
  return Array.isArray(deny) ? deny.map(String) : [];
}

/** The deny rule that has to cover a file under `beautifact/`. */
function ruleFor(path: string): string | undefined {
  const [first = '', ...rest] = path.split('/');
  if (rest.length === 0) return first.includes('.') ? 'Read(./beautifact/*.*)' : undefined;
  return ['docs', 'history', 'features', 'node_modules'].includes(first) ? `Read(./beautifact/${first}/**)` : undefined;
}

describe('Always-on line and read guard', () => {
  it('004-S07-T7.1 «Line is present and short»', async () => {
    // Test 004-S07-T7.1 «Line is present and short»: Each file is exactly `Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.` and one newline. Its token count is at most 40.
    const { root } = makeRoot();

    await install(root);

    for (const path of ['CLAUDE.md', 'AGENTS.md']) {
      const text = root.text(path) ?? '';
      expect(text, path).toBe(`${LINE}\n`);
      expect(tokenCount(text), path).toBeLessThanOrEqual(40);
    }
  });

  it('004-S07-T7.2 «Read of the tool directory is denied»', async () => {
    // Test 004-S07-T7.2 «Read of the tool directory is denied»: It is exactly `Read(./beautifact/*.*)`, `Read(./beautifact/docs/**)`, `Read(./beautifact/history/**)`, `Read(./beautifact/features/**)`, `Read(./beautifact/node_modules/**)`, once each.
    const { root } = makeRoot();

    await install(root);

    expect([...denyList(root)].sort()).toEqual([...DENY_RULES].sort());
  });

  it('004-S07-T7.3 «Read of the tool directory is denied»', async () => {
    // Test 004-S07-T7.3 «Read of the tool directory is denied»: Each file is `beautifact/<name with a dot>` or sits under `docs/`, `history/`, or `features/`, so a T7.2 rule covers every one.
    const source = 'openspec/changes/001-demo/proposal.md';
    const { root } = makeRoot({
      'openspec/project.md': '# Demo\n',
      [source]: [
        '## Why',
        '<!-- bf:sec m4q1 -->',
        'Lock accounts.',
        '',
        '#### Scenario: Lockout',
        '<!-- bf:ac p9w3 -->',
        '- **Given** four failures',
        '- **When** one more failure happens',
        '- **Then** the account is locked',
        '',
      ].join('\n'),
    });
    await install(root);

    expect((await runBfIn(root, ['build', source])).code).toBe(0);
    expect((await runBfIn(root, ['export', '--feature', source])).code).toBe(0);

    const files = [...listTree(root.path('beautifact')).files.keys()].filter((path) => !path.startsWith('themes/'));
    for (const folder of ['docs/', 'history/', 'features/']) {
      expect(files.some((path) => path.startsWith(folder)), `a file under ${folder}`).toBe(true);
    }
    const deny = denyList(root);
    const uncovered = files.filter((path) => {
      const rule = ruleFor(path);
      return rule === undefined || !deny.includes(rule);
    });
    expect(uncovered, 'files under beautifact/ that no deny rule covers').toEqual([]);
  });

  it('004-S07-T7.4 «Theme files are readable»', async () => {
    // Test 004-S07-T7.4 «Theme files are readable»: No deny rule is `Read(./beautifact/**)` or names `themes`. `.cursorignore` holds exactly `beautifact/*` then `!beautifact/themes/`, and no line `beautifact/`.
    const { root } = makeRoot();

    await install(root);

    const deny = denyList(root);
    expect(deny.length).toBeGreaterThan(0);
    expect(deny.filter((rule) => rule === OLD_RULE || rule.includes('themes'))).toEqual([]);
    expect(linesOf(root.text(IGNORE)).filter((line) => line !== '')).toEqual(['beautifact/*', '!beautifact/themes/']);
  });

  it('004-S07-T7.5 «Theme files are readable»', async () => {
    // Test 004-S07-T7.5 «Theme files are readable»: The old bytes stay in order. Each run prints exactly one `W-init` line for each of the two files, saying that the old rule still blocks `beautifact/themes/`. The new entries appear once.
    const { root } = makeRoot();
    root.write(SETTINGS, `${JSON.stringify({ permissions: { deny: [OLD_RULE] } }, null, 2)}\n`);
    root.write(IGNORE, 'beautifact/\n');
    const before = new Map([SETTINGS, IGNORE].map((path) => [path, root.bytes(path) ?? Buffer.alloc(0)]));

    const runs = [await install(root), await install(root)];

    for (const [index, run] of runs.entries()) {
      for (const path of before.keys()) {
        const warned = run.lines.filter((line) => line.startsWith('W-init') && line.includes(path));
        expect(warned, `run ${String(index + 1)}, W-init lines for ${path}`).toHaveLength(1);
        expect(warned[0]).toContain('beautifact/themes/');
        expect(warned[0]).toMatch(/block/i);
      }
    }
    for (const [path, old] of before) expect(onlyInserted(old, root.bytes(path)), `${path} keeps its bytes`).toBe(true);
    const deny = denyList(root);
    for (const rule of DENY_RULES) expect(countOf(deny, rule), rule).toBe(1);
    for (const line of ['beautifact/*', '!beautifact/themes/']) {
      expect(linesOf(root.text(IGNORE)).filter((held) => held === line), line).toHaveLength(1);
    }
  });
});
