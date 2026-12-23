import { mkdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listTree, makeRoot, runBfIn } from '../support/install.js';
import { Project, SHARED_CONFIG } from '../support/project.js';
import { expectAllow, expectDeny, guardProject, guardRun, payload, under } from '../support/read-blocks.js';

/** One guard run for `<root>/<path>`, with the absolute path in the payload. */
const read = (root: Project, path: string) => guardRun(root, payload(root.root, under(root.root, path)));

describe('bf guard', () => {
  it('006-S03-T1.1 «A built page is refused»', async () => {
    // Test 006-S03-T1.1 «A built page is refused»: deny. `reason` is one non-empty line of at most 200 characters that names `beautifact/`. No file is created or changed.
    const root = guardProject();
    const before = listTree(root.root);

    const run = await read(root, 'beautifact/docs/a.html');

    const reason = expectDeny(run, 'beautifact/docs/a.html');
    expect(reason, 'the reason is one line').not.toMatch(/[\r\n]/);
    expect(reason.length, 'reason length').toBeLessThanOrEqual(200);
    expect(reason, 'the reason').toContain('beautifact/');
    expect(listTree(root.root), 'files and folders').toEqual(before);
  });

  it('006-S03-T1.2 «A built page is refused»', async () => {
    // Test 006-S03-T1.2 «A built page is refused»: deny for each, so only the exact folder `themes` is open.
    const root = guardProject();

    for (const path of [
      'beautifact/config.json',
      'beautifact/history/x/v0001.html',
      'beautifact/themes-old/x.html',
      'beautifact/themes.html',
    ]) {
      expectDeny(await read(root, path), path);
    }
  });

  it('006-S03-T1.3 «A built page is refused»', async () => {
    // Test 006-S03-T1.3 «A built page is refused»: deny for each.
    const root = guardProject();

    for (const path of ['beautifact/themes/../docs/a.html', 'src/../beautifact/docs/a.html']) {
      expect(under(root.root, path), `${path}: the raw path keeps ..`).toContain('..');

      expectDeny(await read(root, path), path);
    }
  });

  it('006-S03-T1.4 «A built page is refused»', async () => {
    // Test 006-S03-T1.4 «A built page is refused»: deny, because a relative path starts at the project root and not at `.agents/`.
    const root = guardProject();

    const run = await guardRun(root, payload(root.root, 'beautifact/docs/a.html'));

    expectDeny(run, 'the relative path beautifact/docs/a.html');
  });

  it('006-S03-T1.5 «A built page is refused»', async () => {
    // Test 006-S03-T1.5 «A built page is refused»: The root folder itself is named `beautifact`: allow for `src/a.ts`, deny for `beautifact/docs/a.html`.
    const { parent } = makeRoot();
    const root = new Project(parent.path('beautifact'), SHARED_CONFIG);
    mkdirSync(root.path('.agents'), { recursive: true });

    expectAllow(await read(root, 'src/a.ts'), 'src/a.ts');
    expectDeny(await read(root, 'beautifact/docs/a.html'), 'beautifact/docs/a.html');
  });

  it('006-S03-T1.6 «A built page is refused»', async () => {
    // Test 006-S03-T1.6 «A built page is refused»: deny, with no other line on stdout, and the config bytes unchanged.
    const root = guardProject();
    root.write('beautifact/config.json', '{');

    const run = await read(root, 'beautifact/docs/a.html');

    expectDeny(run, 'beautifact/docs/a.html with a broken config');
    expect(root.text('beautifact/config.json'), 'beautifact/config.json').toBe('{');
  });

  it('006-S03-T1.7 «A built page is refused»', async () => {
    // Test 006-S03-T1.7 «A built page is refused»: On Windows deny, deny, allow for `Beautifact\DOCS\a.html`, `beautifact/docs/a.html` with `/` separators, and `BEAUTIFACT\Themes\default\theme.html`. Elsewhere only the `/` case, which is a deny.
    const root = guardProject();
    const windows = process.platform === 'win32';
    const slashed = `${root.root.split('\\').join('/')}/beautifact/docs/a.html`;

    if (windows) expectDeny(await read(root, 'Beautifact/DOCS/a.html'), 'Beautifact\\DOCS\\a.html');
    expectDeny(await guardRun(root, payload(root.root, slashed)), 'beautifact/docs/a.html with / separators');
    if (windows) expectAllow(await read(root, 'BEAUTIFACT/Themes/default/theme.html'), 'BEAUTIFACT\\Themes\\default\\theme.html');
  });

  it('006-S03-T1.8 «A theme file is allowed»', async () => {
    // Test 006-S03-T1.8 «A theme file is allowed»: allow for each.
    const root = guardProject();

    for (const path of ['beautifact/themes/default/theme.html', 'beautifact/docs/../themes/default/theme.html']) {
      expectAllow(await read(root, path), path);
    }
  });

  it('006-S03-T1.9 «A theme file is allowed»', async () => {
    // Test 006-S03-T1.9 «A theme file is allowed»: allow for each. Only the path is judged, and only the project's own `beautifact/`.
    const root = guardProject();

    const readme = await guardRun(root, payload(root.root, under(root.root, 'README.md'), 'read_file', 'read beautifact/docs/a.html'));

    expectAllow(readme, 'README.md');
    for (const path of [
      'beautifact-new/docs/a.html',
      'src/beautifact/docs/a.html',
      'beautifact/../src/a.ts',
      '../other/beautifact/docs/a.html',
    ]) {
      expectAllow(await read(root, path), path);
    }
  });

  it('006-S03-T1.10 «A theme file is allowed»', async () => {
    // Test 006-S03-T1.10 «A theme file is allowed»: allow for each, and nothing on stderr.
    const root = guardProject();
    const cases: [string, string][] = [
      ['empty stdin', ''],
      ['not json', 'not json'],
      ['null', 'null'],
      ['[]', '[]'],
      ['{}', '{}'],
      ['toolCall without args', JSON.stringify({ toolCall: { name: 'read_file' } })],
      ['Path missing', JSON.stringify({ toolCall: { name: 'read_file', args: {} } })],
      ['Path 5', payload(root.root, 5)],
      ['Path empty', payload(root.root, '')],
    ];

    for (const [label, input] of cases) {
      const run = await guardRun(root, input);

      expectAllow(run, label);
      expect(run.err, `${label}: stderr lines`).toEqual([]);
    }
  });

  it('006-S03-T1.11 «A theme file is allowed»', async () => {
    // Test 006-S03-T1.11 «A theme file is allowed»: allow, because it is not a read.
    const root = guardProject();

    const run = await guardRun(root, payload(root.root, under(root.root, 'beautifact/docs/a.html'), 'write_to_file'));

    expectAllow(run, 'write_to_file of beautifact/docs/a.html');
  });

  it('006-S03-T1.12 «A built page is refused»', async () => {
    // Test 006-S03-T1.12 «A built page is refused»: The usage line names the word `guard`, exit 1.
    const { root } = makeRoot();

    const run = await runBfIn(root, ['nope']);

    const usage = run.lines.filter((line) => line.startsWith('usage:'));
    expect(usage, 'usage lines').toHaveLength(1);
    expect(usage[0], 'the usage line').toMatch(/\bguard\b/);
    expect(run.code, 'exit code').toBe(1);
  });
});
