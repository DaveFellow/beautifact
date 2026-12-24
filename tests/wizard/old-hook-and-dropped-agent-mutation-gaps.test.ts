import { describe, expect, it } from 'vitest';
import { installAgents, linesAbout } from '../support/agents.js';
import { at, CLAUDE_HOOK_ENTRY, countOf, makeRoot, OPENSPEC_PROJECT, readJson } from '../support/install.js';
import { OPENSPEC_WATCH, type Project } from '../support/project.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const CURSOR_HOOKS = '.cursor/hooks.json';
const AGY_HOOKS = '.agents/hooks.json';
const GEMINI_IGNORE = '.geminiignore';
const CONFIG = 'beautifact/config.json';
/** «A copy» of beautifact in the project root. */
const COPY = 'node_modules/beautifact/dist/bin.js';
const THREE_AGENTS = 'claude,cursor,antigravity';

const ROOT_HOOK = `node ${COPY} hook`;
const ROOT_GUARD = `node ../${COPY} guard`;

const cursorToolEntry = (command: string) => ({ matcher: 'Write|StrReplace|Edit', command });
const guardEntry = (command: string) => ({ matcher: 'read_file', hooks: [{ type: 'command', command, timeout: 10 }] });
/** A Claude Code hook entry that runs `command` as a shell line. */
const claudeEntry = (command: string) => ({ matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command }] });
/** A `node` hook of Claude Code whose first argument is `path`. */
const argsEntry = (path: string) => ({
  matcher: 'Write|Edit|MultiEdit',
  hooks: [{ type: 'command', command: 'node', args: [path, 'hook'] }],
});
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
const cursorJson = (postToolUse: string[], afterFileEdit: string[]): string =>
  json({
    version: 1,
    hooks: { postToolUse: postToolUse.map(cursorToolEntry), afterFileEdit: afterFileEdit.map((command) => ({ command })) },
  });
/** A config with a saved agent choice. */
const configFor = (agents: string[]): string => json({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, agents });

/** A hook list after init: its name, what it holds, your own entries, and the one init added. */
type HookList = [name: string, list: unknown, own: unknown[], added: unknown];

/** The four hook lists of the three hook files, as they are now. */
function hookLists(
  root: Project,
  claude: { own: unknown[]; added: unknown },
  cursor: { own: string[]; added: string },
  antigravity: { own: string[]; added: string },
): HookList[] {
  const cursorList = (event: string): unknown => at(readJson(root, CURSOR_HOOKS), 'hooks', event);
  return [
    ['PostToolUse', at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), claude.own, claude.added],
    ['postToolUse', cursorList('postToolUse'), cursor.own.map(cursorToolEntry), cursorToolEntry(cursor.added)],
    ['afterFileEdit', cursorList('afterFileEdit'), cursor.own.map((command) => ({ command })), { command: cursor.added }],
    [
      'PreToolUse',
      at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'),
      antigravity.own.map(guardEntry),
      guardEntry(antigravity.added),
    ],
  ];
}

/** Asserts each list holds your own entries and the added one, each once, and nothing else. */
function expectOwnAndAdded(lists: HookList[]): void {
  for (const [name, list, own, added] of lists) {
    expect(list, name).toHaveLength(own.length + 1);
    for (const entry of own) expect(countOf(list, entry), `${name}: your own ${JSON.stringify(entry)}`).toBe(1);
    expect(countOf(list, added), `${name}: the entry init added`).toBe(1);
  }
}

describe('Old hooks: your own look-alike hooks', () => {
  it('008-S10-T5.22 «Old hook is updated»', async () => {
    // Test 008-S10-T5.22 «Old hook is updated»: Every own entry is unchanged and there once, and the root command is there once: 4 entries in each Cursor list and in `PreToolUse`, 3 in `PostToolUse`.
    const cursorOwn = [`cd app && node ${COPY} hook`, 'node tools/beautifact/dist/cli.js hook', 'node tools/beautifact/dist/bin.js guard'];
    const agyOwn = [
      `cd app && node ../${COPY} guard`,
      'node ../tools/beautifact/dist/cli.js guard',
      'node ../tools/beautifact/dist/bin.js hook',
    ];
    const claudeOwn = [`\${CLAUDE_PROJECT_DIR}/${COPY}~`, '${CLAUDE_PROJECT_DIR}/tools/beautifact/dist/cli.js'].map(argsEntry);
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [COPY]: '',
      [CLAUDE_SETTINGS]: json({ hooks: { PostToolUse: claudeOwn } }),
      [CURSOR_HOOKS]: cursorJson(cursorOwn, cursorOwn),
      [AGY_HOOKS]: json({ beautifact: { PreToolUse: agyOwn.map(guardEntry) } }),
    });

    await installAgents(root, THREE_AGENTS);

    expectOwnAndAdded(
      hookLists(
        root,
        { own: claudeOwn, added: CLAUDE_HOOK_ENTRY },
        { own: cursorOwn, added: ROOT_HOOK },
        { own: agyOwn, added: ROOT_GUARD },
      ),
    );
  });

  it('008-S10-T5.23 «Old hook is updated»', async () => {
    // Test 008-S10-T5.23 «Old hook is updated»: Each list holds exactly two entries: your own, unchanged, and the new one with `<abs root>/dist/bin.js`, written with `/`, and quoted in the Cursor and Antigravity commands only when the path has a space or a bracket.
    const inRoot = argsEntry('${CLAUDE_PROJECT_DIR}/dist/bin.js');
    const own = argsEntry('/dist/bin.js');
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      'dist/bin.js': '',
      [CLAUDE_SETTINGS]: json({ hooks: { PostToolUse: [inRoot, own] } }),
      [CURSOR_HOOKS]: cursorJson(['node dist/bin.js hook', 'node /dist/bin.js hook'], ['node dist/bin.js hook', 'node /dist/bin.js hook']),
      [AGY_HOOKS]: json({ beautifact: { PreToolUse: ['node ../dist/bin.js guard', 'node /dist/bin.js guard'].map(guardEntry) } }),
    });
    root.write(CONFIG, json({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir: root.root }));

    await installAgents(root, THREE_AGENTS);

    const target = `${root.root.replaceAll('\\', '/')}/dist/bin.js`;
    const word = /[ ()[\]{}]/.test(target) ? `"${target}"` : target;
    expectOwnAndAdded(
      hookLists(
        root,
        { own: [own], added: argsEntry(target) },
        { own: ['node /dist/bin.js hook'], added: `node ${word} hook` },
        { own: ['node /dist/bin.js guard'], added: `node ${word} guard` },
      ),
    );
  });
});

describe('Dropped agents: what counts as something init added', () => {
  it('008-S10-T5.24 «A dropped agent loses its skills»', async () => {
    // Test 008-S10-T5.24 «A dropped agent loses its skills»: No `kept:` line at all, the three files keep their bytes, exit 0.
    const files: Record<string, string> = {
      [CLAUDE_SETTINGS]: json({ hooks: { PostToolUse: [claudeEntry('echo mine')] } }),
      [CURSOR_HOOKS]: cursorJson(['echo mine'], ['echo mine']),
      [AGY_HOOKS]: '{"mine": "x',
    };
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configFor(['claude', 'cursor', 'antigravity']), ...files });

    const run = await installAgents(root, 'codex');

    expect(
      run.lines.filter((line) => line.startsWith('kept:')),
      'kept: lines',
    ).toEqual([]);
    for (const [path, text] of Object.entries(files)) expect(root.text(path), path).toBe(text);
  });

  it('008-S10-T5.25 «A dropped agent loses its skills»', async () => {
    // Test 008-S10-T5.25 «A dropped agent loses its skills»: Both files keep their bytes; one line reads `kept: .cursor/hooks.json still holds what init added for cursor`, and one reads `kept: .geminiignore still holds what init added for gemini`.
    const hooks = json({ version: 1, hooks: { postToolUse: [String.raw`.\tools\fmt.cmd`, ROOT_HOOK].map(cursorToolEntry) } });
    const ignore = 'beautifact/*\n';
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [CONFIG]: configFor(['claude', 'cursor', 'gemini']),
      [CURSOR_HOOKS]: hooks,
      [GEMINI_IGNORE]: ignore,
    });

    const run = await installAgents(root, 'claude');

    expect(root.text(CURSOR_HOOKS), CURSOR_HOOKS).toBe(hooks);
    expect(root.text(GEMINI_IGNORE), GEMINI_IGNORE).toBe(ignore);
    expect(linesAbout(run, 'kept:', CURSOR_HOOKS)).toEqual([`kept: ${CURSOR_HOOKS} still holds what init added for cursor`]);
    expect(linesAbout(run, 'kept:', GEMINI_IGNORE)).toEqual([`kept: ${GEMINI_IGNORE} still holds what init added for gemini`]);
  });
});
