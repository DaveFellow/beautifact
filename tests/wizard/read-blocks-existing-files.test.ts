import { linkSync, lstatSync, mkdirSync, readdirSync, readlinkSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CODEX_FILES,
  deletedLines,
  freshWith,
  installAgents,
  linesAbout,
  SHARED_SKILLS,
  TOOL_FILES,
} from '../support/agents.js';
import { at, countOf, isPlainFile, makeRoot, onlyInserted, OPENSPEC_PROJECT, readJson, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import {
  ANTIGRAVITY_HOOKS,
  filledLines,
  GEMINI_IGNORE,
  GEMINI_LINES,
  GUARD_ENTRY,
  OPENCODE_CONFIG,
  OPENCODE_RULES,
} from '../support/read-blocks.js';
import type { SplitRun } from '../support/split-run.js';

/** `.geminiignore` with CRLF ends and no final newline. */
const OLD_IGNORE = 'dist/\r\n*.log';

/** `opencode.json` with tabs, no final newline, and one rule. */
const OLD_RULE = { action: 'read', resource: '*', effect: 'allow' };
const OLD_OPENCODE = '{\n\t"model": "example/model-1",\n\t"permissions": [\n\t\t{ "action": "read", "resource": "*", "effect": "allow" }\n\t]\n}';

/** `.agents/hooks.json` with a group of its own, and another entry in the `beautifact` group. */
const MY_LOCK = { PreToolUse: [{ matcher: 'write_to_file', hooks: [{ type: 'command', command: 'node lock.js' }] }] };
const OTHER_ENTRY = { matcher: 'run_command', hooks: [{ type: 'command', command: 'node check.js' }] };
const OLD_HOOKS = `${JSON.stringify({ 'my-lock': MY_LOCK, beautifact: { PreToolUse: [OTHER_ENTRY] } }, null, 2)}\n`;

const STARTING_FILES: [path: string, text: string][] = [
  [GEMINI_IGNORE, OLD_IGNORE],
  [OPENCODE_CONFIG, OLD_OPENCODE],
  [ANTIGRAVITY_HOOKS, OLD_HOOKS],
];

/** The three targets as links to files outside the root. */
const LINKED_TARGETS: [path: string, outside: string, text: string][] = [
  [GEMINI_IGNORE, 'outside-geminiignore', 'dist/\n'],
  [OPENCODE_CONFIG, 'outside-opencode.json', '{}\n'],
  [ANTIGRAVITY_HOOKS, 'outside-hooks.json', '{}\n'],
];

/** Runs the fresh install for `agents` in `root`, and asserts it exits with code 0. */
async function install(root: Project, agents: string): Promise<SplitRun> {
  const run = await runBfIn(root, freshWith(agents));
  expect(run.code, `install --agents ${agents}: exit code`).toBe(0);
  return run;
}

function expectWritten(root: Project, files: readonly string[], label = ''): void {
  for (const file of files) expect(isPlainFile(root, file), `${label}${file} is written`).toBe(true);
}

/** Exactly one `W-init` line names `path`, `others` are written, and the command exits with code 0. */
function expectLeftAlone(root: Project, run: SplitRun, path: string, others: readonly string[], label: string): void {
  expect(linesAbout(run, 'W-init', path), `${label}: W-init lines naming ${path}`).toHaveLength(1);
  expect(others, `${label}: the other files`).toHaveLength(11);
  expectWritten(root, others, `${label}: `);
  expect(run.code, `${label}: exit code`).toBe(0);
}

/** Runs the fresh install with `path` holding `bytes`, and checks it keeps them and only warns. */
async function expectBytesKept(agents: string, path: string, bytes: Buffer, others: readonly string[], label: string): Promise<void> {
  const { root } = makeRoot();
  root.write(path, bytes);

  const run = await runBfIn(root, freshWith(agents));

  // A boolean, so that a failure does not print 5 MB.
  expect(root.bytes(path)?.equals(bytes), `${label}: ${path} keeps its bytes`).toBe(true);
  expectLeftAlone(root, run, path, others, label);
}

/** Runs the fresh install with a folder at `path`, and checks it stays empty and only warns. */
async function expectFolderKept(agents: string, path: string, others: readonly string[]): Promise<void> {
  const { root } = makeRoot();
  mkdirSync(root.path(path), { recursive: true });

  const run = await runBfIn(root, freshWith(agents));

  expect(lstatSync(root.path(path)).isDirectory(), `${path} is still a folder`).toBe(true);
  expect(readdirSync(root.path(path)), `${path} entries`).toEqual([]);
  expectLeftAlone(root, run, path, others, `${path} as a folder`);
}

/** True when the folder pattern of an ignore line or a rule covers `path`. */
const covers = (pattern: string, path: string): boolean => path.startsWith(pattern.replace(/\*+$/, '').replace(/\/?$/, '/'));

/** Whether the last `.geminiignore` line that matches `path` blocks it. */
function ignored(text: string | undefined, path: string): boolean {
  const last = filledLines(text)
    .filter((line) => covers(line.replace(/^!/, ''), path))
    .at(-1);
  return last !== undefined && !last.startsWith('!');
}

/** The effect of the last `opencode.json` read rule that matches `path`. */
function effect(root: Project, path: string): unknown {
  const rules = at(readJson(root, OPENCODE_CONFIG), 'permissions');
  const matching = (Array.isArray(rules) ? (rules as unknown[]) : []).filter((rule) => {
    const resource = at(rule, 'resource');
    return at(rule, 'action') === 'read' && typeof resource === 'string' && covers(resource, path);
  });
  return at(matching.at(-1), 'effect');
}

describe('Read blocks in files that already exist', () => {
  it('006-S03-T3.1 «Init keeps what a settings file already holds»', async () => {
    // Test 006-S03-T3.1 «Init keeps what a settings file already holds»: The old bytes are a prefix. After them, each of `GEMINI_LINES` appears once, in order, with CRLF ends.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [GEMINI_IGNORE]: OLD_IGNORE });

    await install(root, 'gemini');

    const text = root.text(GEMINI_IGNORE) ?? '';
    expect(text.startsWith(OLD_IGNORE), 'the old bytes are a prefix').toBe(true);
    const added = text.slice(OLD_IGNORE.length);
    expect(added.startsWith('\r\n'), 'the old last line gets a CRLF end').toBe(true);
    expect(added.endsWith('\r\n'), 'the added lines end with CRLF').toBe(true);
    expect(
      added.split('\r\n').filter((line) => line !== ''),
      'the added lines',
    ).toEqual(GEMINI_LINES);
  });

  it('006-S03-T3.2 «Init keeps what a settings file already holds»', async () => {
    // Test 006-S03-T3.2 «Init keeps what a settings file already holds»: `onlyInserted` holds, and it parses. `model` is unchanged. `permissions` is the old rule followed by `OPENCODE_RULES`, since the last match wins.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [OPENCODE_CONFIG]: OLD_OPENCODE });

    await install(root, 'opencode');

    expect(onlyInserted(Buffer.from(OLD_OPENCODE), root.bytes(OPENCODE_CONFIG)), 'only inserted bytes').toBe(true);
    const parsed = readJson(root, OPENCODE_CONFIG);
    expect(parsed, `${OPENCODE_CONFIG} parses`).toBeDefined();
    expect(at(parsed, 'model'), 'model').toBe('example/model-1');
    expect(at(parsed, 'permissions'), 'permissions').toEqual([OLD_RULE, ...OPENCODE_RULES]);
  });

  it('006-S03-T3.3 «Init keeps what a settings file already holds»', async () => {
    // Test 006-S03-T3.3 «Init keeps what a settings file already holds»: `onlyInserted` holds, and it parses. `my-lock` and the other entry are unchanged. `GUARD_ENTRY` is in `beautifact` › `PreToolUse` once.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [ANTIGRAVITY_HOOKS]: OLD_HOOKS });

    await install(root, 'antigravity');

    expect(onlyInserted(Buffer.from(OLD_HOOKS), root.bytes(ANTIGRAVITY_HOOKS)), 'only inserted bytes').toBe(true);
    const parsed = readJson(root, ANTIGRAVITY_HOOKS);
    expect(parsed, `${ANTIGRAVITY_HOOKS} parses`).toBeDefined();
    expect(at(parsed, 'my-lock'), 'my-lock').toEqual(MY_LOCK);
    const entries = at(parsed, 'beautifact', 'PreToolUse');
    expect(countOf(entries, OTHER_ENTRY), 'the other entry').toBe(1);
    expect(countOf(entries, GUARD_ENTRY), 'GUARD_ENTRY').toBe(1);
  });

  it('006-S03-T3.4 «Init keeps what a settings file already holds»', async () => {
    // Test 006-S03-T3.4 «Init keeps what a settings file already holds»: The second run leaves all three files byte-identical and prints no `wrote:` line that names any of them.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, ...Object.fromEntries(STARTING_FILES) });
    await install(root, 'gemini,opencode,antigravity');
    for (const [path, text] of STARTING_FILES) expect(root.text(path), `first run adds to ${path}`).not.toBe(text);
    const first = STARTING_FILES.map(([path]) => root.bytes(path));

    const again = await runBfIn(root, ['init']);

    expect(again.code, 'exit code').toBe(0);
    for (const [index, [path]] of STARTING_FILES.entries()) {
      expect(root.bytes(path), `${path} bytes`).toEqual(first[index]);
      expect(linesAbout(again, 'wrote:', path), `wrote: lines naming ${path}`).toEqual([]);
    }
  });

  it('006-S03-T3.5 «Gemini CLI gets ignore lines»', async () => {
    // Test 006-S03-T3.5 «Gemini CLI gets ignore lines»: Old bytes stay (`onlyInserted`). In each file, the last entry that matches `beautifact/docs/a.html` blocks it, and the last that matches `beautifact/themes/default/theme.html` keeps it readable.
    const oldIgnore = '!beautifact/themes/\n';
    const oldOpencode = `${JSON.stringify({ permissions: [OPENCODE_RULES[1]] }, null, 2)}\n`;
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [GEMINI_IGNORE]: oldIgnore, [OPENCODE_CONFIG]: oldOpencode });

    await install(root, 'gemini,opencode');

    expect(onlyInserted(Buffer.from(oldIgnore), root.bytes(GEMINI_IGNORE)), `${GEMINI_IGNORE}: only inserted bytes`).toBe(true);
    expect(onlyInserted(Buffer.from(oldOpencode), root.bytes(OPENCODE_CONFIG)), `${OPENCODE_CONFIG}: only inserted bytes`).toBe(true);
    const ignore = root.text(GEMINI_IGNORE);
    expect(ignored(ignore, 'beautifact/docs/a.html'), `${GEMINI_IGNORE} blocks the page`).toBe(true);
    expect(ignored(ignore, 'beautifact/themes/default/theme.html'), `${GEMINI_IGNORE} blocks the theme`).toBe(false);
    expect(effect(root, 'beautifact/docs/a.html'), `${OPENCODE_CONFIG}: the page`).toBe('deny');
    expect(effect(root, 'beautifact/themes/default/theme.html'), `${OPENCODE_CONFIG}: the theme`).toBe('allow');
  });

  it('006-S03-T3.6 «Gemini CLI gets ignore lines»', async () => {
    // Test 006-S03-T3.6 «Gemini CLI gets ignore lines»: The old line stays, `GEMINI_LINES` are added once, and exactly one `W-init` line names `.geminiignore` and `beautifact/themes/`.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [GEMINI_IGNORE]: 'beautifact/\n' });

    const run = await install(root, 'gemini');

    expect(filledLines(root.text(GEMINI_IGNORE)), `${GEMINI_IGNORE} lines`).toEqual(['beautifact/', ...GEMINI_LINES]);
    const warnings = linesAbout(run, 'W-init', GEMINI_IGNORE);
    expect(warnings, `W-init lines naming ${GEMINI_IGNORE}`).toHaveLength(1);
    expect(warnings[0], 'the W-init line').toContain('beautifact/themes/');
  });

  it('006-S03-T3.7 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 006-S03-T3.7 «Init leaves a target it cannot add to unchanged»: Each stays unchanged, exactly one `W-init` line names it, the other 11 files are written, exit 0.
    const open = '{"note":"';
    const close = '"}';
    const cases: [string, Buffer][] = [
      ['broken JSON', Buffer.from('{')],
      ['a list', Buffer.from('[]')],
      ['permissions is an object', Buffer.from('{"permissions": {}}')],
      ['a // comment', Buffer.from('{\n  // mine\n  "model": "example/model-1"\n}\n')],
      ['UTF-16', Buffer.from('\uFEFF{"model": "example/model-1"}\n', 'utf16le')],
      ['5,000,001 bytes', Buffer.from(`${open}${'a'.repeat(5_000_001 - open.length - close.length)}${close}`)],
    ];

    for (const [label, bytes] of cases) await expectBytesKept('opencode', OPENCODE_CONFIG, bytes, CODEX_FILES, label);
    await expectFolderKept('opencode', OPENCODE_CONFIG, CODEX_FILES);
  }, 30_000);

  it('006-S03-T3.8 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 006-S03-T3.8 «Init leaves a target it cannot add to unchanged»: Each stays unchanged, exactly one `W-init` line names it, the other 11 files are written, exit 0.
    for (const text of ['{', '{"beautifact": []}', '{"beautifact": {"PreToolUse": {}}}']) {
      await expectBytesKept('antigravity', ANTIGRAVITY_HOOKS, Buffer.from(text), CODEX_FILES, text);
    }
    const geminiOthers = [...TOOL_FILES, ...SHARED_SKILLS, 'GEMINI.md'];
    await expectFolderKept('gemini', GEMINI_IGNORE, geminiOthers);
    await expectBytesKept('gemini', GEMINI_IGNORE, Buffer.from('\uFEFFdist/\r\n', 'utf16le'), geminiOthers, 'UTF-16');
  }, 30_000);

  it('006-S03-T3.9 «Init refuses a symlinked target»', async () => {
    // Test 006-S03-T3.9 «Init refuses a symlinked target»: The outside files keep their bytes, the links stay, one `W-init` line names each, both `.agents/skills/` skills and the tool files are written, exit 0.
    const outsideFiles = Object.fromEntries(LINKED_TARGETS.map(([, outside, text]) => [outside, text]));
    const { root, parent } = makeRoot(OPENSPEC_PROJECT, outsideFiles);
    mkdirSync(root.path('.agents'));
    for (const [path, outside] of LINKED_TARGETS) symlinkSync(parent.path(outside), root.path(path), 'file');

    const run = await runBfIn(root, freshWith('gemini,opencode,antigravity'));

    for (const [path, outside, text] of LINKED_TARGETS) {
      expect(parent.text(outside), `<root>/../${outside}`).toBe(text);
      expect(lstatSync(root.path(path)).isSymbolicLink(), `${path} is a symlink`).toBe(true);
      expect(readlinkSync(root.path(path)), `${path} target`).toBe(parent.path(outside));
      expect(linesAbout(run, 'W-init', path), `W-init lines naming ${path}`).toHaveLength(1);
    }
    expectWritten(root, [...TOOL_FILES, ...SHARED_SKILLS]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S03-T3.10 «Init leaves a hard-linked target unchanged»', async () => {
    // Test 006-S03-T3.10 «Init leaves a hard-linked target unchanged»: The files keep their bytes under both names, one `W-init` line names each, the other files are written, exit 0.
    const outsideFiles = Object.fromEntries(LINKED_TARGETS.map(([, outside, text]) => [outside, text]));
    const { root, parent } = makeRoot(OPENSPEC_PROJECT, outsideFiles);
    mkdirSync(root.path('.agents'));
    for (const [path, outside] of LINKED_TARGETS) linkSync(parent.path(outside), root.path(path));

    const run = await runBfIn(root, freshWith('gemini,opencode,antigravity'));

    for (const [path, outside, text] of LINKED_TARGETS) {
      expect(parent.text(outside), `<root>/../${outside}`).toBe(text);
      expect(root.text(path), path).toBe(text);
      expect(linesAbout(run, 'W-init', path), `W-init lines naming ${path}`).toHaveLength(1);
    }
    expectWritten(root, [...TOOL_FILES, ...SHARED_SKILLS, 'GEMINI.md', 'AGENTS.md']);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S03-T3.11 «A dropped agent loses its skills»', async () => {
    // Test 006-S03-T3.11 «A dropped agent loses its skills»: `.geminiignore`, `opencode.json`, and `.agents/hooks.json` keep their bytes. One line each reads `kept: <path> still holds what init added for <agent>`, for `gemini`, `opencode`, and `antigravity`. No `deleted:` line names them.
    const blocks: [path: string, agent: string][] = [
      [GEMINI_IGNORE, 'gemini'],
      [OPENCODE_CONFIG, 'opencode'],
      [ANTIGRAVITY_HOOKS, 'antigravity'],
    ];
    const { root } = makeRoot();
    await installAgents(root, 'gemini,opencode,antigravity');
    const before = blocks.map(([path]) => root.bytes(path));
    for (const [index, [path]] of blocks.entries()) expect(before[index], `${path} is installed`).toBeDefined();

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    expect(run.code, 'exit code').toBe(0);
    for (const [index, [path, agent]] of blocks.entries()) {
      expect(root.bytes(path), `${path} bytes`).toEqual(before[index]);
      expect(linesAbout(run, 'kept:', path), `kept: lines naming ${path}`).toEqual([
        `kept: ${path} still holds what init added for ${agent}`,
      ]);
      expect(
        deletedLines(run).filter((line) => line.includes(path)),
        `deleted: lines naming ${path}`,
      ).toEqual([]);
    }
  });
});
