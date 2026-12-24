import { isDeepStrictEqual } from 'node:util';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  countOf,
  CURSOR_TOOL_ENTRY,
  DENY_RULES,
  FRESH_INSTALL,
  HOOK_COMMAND,
  isPlainFile,
  isRecord,
  LINE,
  LISTED_FILES,
  linesNaming,
  linesOf,
  listTree,
  makeRoot,
  onlyInserted,
  OPENSPEC_PROJECT,
  readJson,
  runBfIn,
} from '../support/install.js';

const SETTINGS = '.claude/settings.json';

const pretty = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** Every folder on the path of a listed file. */
const LISTED_FOLDERS = new Set(
  LISTED_FILES.flatMap((file) => {
    const parts = file.split('/').slice(0, -1);
    return parts.map((_, end) => parts.slice(0, end + 1).join('/'));
  }),
);

/**
 * `parsed` with what init may add taken out: the deny rules from `permissions.deny` and the hook entry from
 * `hooks.PostToolUse`, unless `old` already held them, and the keys that held only those.
 */
function withoutAdded(parsed: unknown, old: Record<string, unknown>): unknown {
  if (!isRecord(parsed)) return parsed;
  const copy = structuredClone(parsed);
  const strip = (parentKey: string, key: string, added: unknown): void => {
    const parent = copy[parentKey];
    if (!isRecord(parent)) return;
    const oldParent = old[parentKey];
    const oldList = isRecord(oldParent) ? oldParent[key] : undefined;
    const list = parent[key];
    if (Array.isArray(list) && countOf(oldList, added) === 0) {
      parent[key] = list.filter((entry) => !isDeepStrictEqual(entry, added));
      if (oldList === undefined && (parent[key] as unknown[]).length === 0) delete parent[key];
    }
    if (!isRecord(oldParent) && Object.keys(parent).length === 0) delete copy[parentKey];
  };
  for (const rule of DENY_RULES) strip('permissions', 'deny', rule);
  strip('hooks', 'PostToolUse', CLAUDE_HOOK_ENTRY);
  return copy;
}

const key = fc.stringMatching(/^[a-zA-Z][a-zA-Z0-9]{0,7}$/);
const extraKeys = (taken: string[]) =>
  fc.dictionary(key.filter((name) => !taken.includes(name)), fc.jsonValue({ maxDepth: 2 }), { maxKeys: 3 });
const hookEntry = fc.record({
  matcher: fc.constantFrom('Bash', 'Write', 'Read|Grep', 'Write|Edit|MultiEdit'),
  hooks: fc.array(fc.record({ type: fc.constant('command'), command: fc.string({ maxLength: 12 }) }), { minLength: 1, maxLength: 2 }),
});
const withOptional = <T>(list: fc.Arbitrary<T[]>, extra: T) =>
  fc.tuple(list, fc.boolean(), fc.nat()).map(([items, include, where]) => {
    if (!include) return items;
    const copy = [...items];
    copy.splice(where % (copy.length + 1), 0, extra);
    return copy;
  });
/** A deny list that may already hold some of the rules init adds. */
const denyList = fc
  .tuple(fc.array(fc.string({ maxLength: 12 }), { maxLength: 3 }), fc.subarray([...DENY_RULES]), fc.nat())
  .map(([items, held, where]) => {
    const copy = [...items];
    copy.splice(where % (copy.length + 1), 0, ...held);
    return copy;
  });
const permissions = fc.tuple(
  fc.option(denyList, { nil: undefined }),
  fc.option(fc.array(fc.string({ maxLength: 12 }), { maxLength: 3 }), { nil: undefined }),
  extraKeys(['deny', 'allow']),
).map(([deny, allow, rest]) => ({ ...rest, ...(deny === undefined ? {} : { deny }), ...(allow === undefined ? {} : { allow }) }));
const hooks = fc.tuple(
  fc.option(withOptional(fc.array(hookEntry.filter((entry) => !isDeepStrictEqual(entry, CLAUDE_HOOK_ENTRY)), { maxLength: 3 }), CLAUDE_HOOK_ENTRY), { nil: undefined }),
  fc.option(fc.array(hookEntry, { maxLength: 2 }), { nil: undefined }),
).map(([post, pre]) => ({ ...(post === undefined ? {} : { PostToolUse: post }), ...(pre === undefined ? {} : { PreToolUse: pre }) }));
const settingsObject = fc.tuple(fc.option(permissions, { nil: undefined }), fc.option(hooks, { nil: undefined }), extraKeys(['permissions', 'hooks'])).map(
  ([perms, hookSet, rest]) => ({ ...rest, ...(perms === undefined ? {} : { permissions: perms }), ...(hookSet === undefined ? {} : { hooks: hookSet }) }),
);
/** The object as JSON text in one of several valid formattings. */
const settingsText = fc
  .tuple(settingsObject, fc.constantFrom<number | string | undefined>(undefined, 2, 4, '\t'), fc.boolean(), fc.constantFrom('', '\n', '  \n'))
  .map(([value, indent, crlf, tail]) => {
    const text = JSON.stringify(value, null, indent) + tail;
    return crlf ? text.replace(/\n/g, '\r\n') : text;
  });

describe('Existing files are kept', () => {
  it('001-S04-T5.1 «Init keeps what a settings file already holds»', async () => {
    // Test 001-S04-T5.1 «Init keeps what a settings file already holds»: each file starts with its old bytes, unchanged; after them, `CLAUDE.md` holds a newline, then the line and one newline; after them, `AGENTS.md` holds the line and one newline
    const claude = '# Demo\n\nRun npm test before a commit.';
    const agents = '# Agents\n\nUse English.\n';
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, 'CLAUDE.md': claude, 'AGENTS.md': agents });

    await runBfIn(root, FRESH_INSTALL);

    expect(root.text('CLAUDE.md'), 'CLAUDE.md').toBe(`${claude}\n${LINE}\n`);
    expect(root.text('AGENTS.md'), 'AGENTS.md').toBe(`${agents}${LINE}\n`);
  });

  it('001-S04-T5.2 «Init keeps what a settings file already holds»', async () => {
    // Test 001-S04-T5.2 «Init keeps what a settings file already holds»: in each file, the old bytes all appear, in their old order (init only inserted text); `.claude/settings.json` parses with `allow` `["Bash(npm test)"]`, `deny` holding `Read(./.env)` and each of the five deny rules, and `PostToolUse` holding the `Bash` entry and the Claude Code hook entry; `.cursor/hooks.json` parses with `afterFileEdit` holding `{"command":"./format.sh"}` and `{"command":"node node_modules/beautifact/dist/bin.js hook"}`, and `postToolUse` holding the Cursor entry; `.cursorignore` holds `.env`, `beautifact/*`, and `!beautifact/themes/`, one per line
    const bashEntry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo done' }] };
    const old = {
      [SETTINGS]: pretty({ permissions: { allow: ['Bash(npm test)'], deny: ['Read(./.env)'] }, hooks: { PostToolUse: [bashEntry] } }),
      '.cursor/hooks.json': pretty({ version: 1, hooks: { afterFileEdit: [{ command: './format.sh' }] } }),
      '.cursorignore': '.env\n',
    };
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, ...old });

    await runBfIn(root, FRESH_INSTALL);

    for (const [path, text] of Object.entries(old)) {
      expect(onlyInserted(Buffer.from(text), root.bytes(path)), `${path} keeps its old bytes in order`).toBe(true);
    }
    const settings = readJson(root, SETTINGS);
    expect(at(settings, 'permissions', 'allow'), 'permissions.allow').toEqual(['Bash(npm test)']);
    expect(countOf(at(settings, 'permissions', 'deny'), 'Read(./.env)'), 'deny holds Read(./.env)').toBe(1);
    for (const rule of DENY_RULES) expect(countOf(at(settings, 'permissions', 'deny'), rule), `deny holds ${rule}`).toBe(1);
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), bashEntry), 'PostToolUse holds the Bash entry').toBe(1);
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'PostToolUse holds the Claude Code hook entry').toBe(1);
    const cursor = readJson(root, '.cursor/hooks.json');
    expect(countOf(at(cursor, 'hooks', 'afterFileEdit'), { command: './format.sh' }), 'afterFileEdit holds ./format.sh').toBe(1);
    expect(countOf(at(cursor, 'hooks', 'afterFileEdit'), { command: HOOK_COMMAND }), `afterFileEdit holds ${HOOK_COMMAND}`).toBe(1);
    expect(countOf(at(cursor, 'hooks', 'postToolUse'), CURSOR_TOOL_ENTRY), 'postToolUse holds the Cursor entry').toBe(1);
    expect(linesOf(root.text('.cursorignore')).filter((line) => line !== ''), '.cursorignore lines').toEqual(['.env', 'beautifact/*', '!beautifact/themes/']);
  });

  it('001-S04-T5.3 «Init keeps what a settings file already holds»', async () => {
    // Test 001-S04-T5.3 «Init keeps what a settings file already holds»: the old bytes all appear in the new file, in their old order; the new file parses, and every old key keeps its old value except where an array gained entries; each of the five deny rules and the Claude Code hook entry appears exactly once
    await fc.assert(
      fc.asyncProperty(settingsText, async (text) => {
        const { root } = makeRoot({ ...OPENSPEC_PROJECT, [SETTINGS]: text });
        const old = JSON.parse(text) as Record<string, unknown>;

        await runBfIn(root, FRESH_INSTALL);

        expect(onlyInserted(Buffer.from(text), root.bytes(SETTINGS)), 'old bytes stay in order').toBe(true);
        const parsed = readJson(root, SETTINGS);
        expect(parsed, 'new file parses').toBeDefined();
        expect(withoutAdded(parsed, old), 'old keys keep their values').toEqual(old);
        for (const rule of DENY_RULES) expect(countOf(at(parsed, 'permissions', 'deny'), rule), `${rule} count`).toBe(1);
        expect(countOf(at(parsed, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'hook entry count').toBe(1);
      }),
      { numRuns: 40 },
    );
  }, 120_000);

  it('001-S04-T5.4 «Init keeps what a settings file already holds»', async () => {
    // Test 001-S04-T5.4 «Init keeps what a settings file already holds»: `.claude/settings.json` bytes are unchanged; exactly one output line names `.claude/settings.json`; the other 16 listed files are written, and the command exits with code 0
    const broken = '{ "permissions": ';
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [SETTINGS]: broken });

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(root.text(SETTINGS), `${SETTINGS} bytes`).toBe(broken);
    expect(linesNaming(run, SETTINGS), `lines naming ${SETTINGS}`).toHaveLength(1);
    for (const file of LISTED_FILES.filter((path) => path !== SETTINGS)) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });

  it('001-S04-T5.5 «Init writes only its listed files»', async () => {
    // Test 001-S04-T5.5 «Init writes only its listed files»: every created or changed file is one of the 17 listed files; every other file has its old bytes, including all of `openspec/`; no folder is created except the folders on the listed paths
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      'README.md': '# Demo',
      '.claude/settings.local.json': '{"permissions":{"allow":[]}}',
      '.claude/agents/review.md': 'Review the code.',
    });
    const before = listTree(root.root);

    await runBfIn(root, FRESH_INSTALL);

    const after = listTree(root.root);
    const listed = new Set<string>(LISTED_FILES);
    const touched = [...after.files].filter(([path, bytes]) => before.files.get(path) !== bytes).map(([path]) => path);
    expect(touched.filter((path) => !listed.has(path)), 'created or changed files outside the list').toEqual([]);
    for (const [path, bytes] of before.files) {
      if (!listed.has(path)) expect(after.files.get(path), `${path} keeps its bytes`).toBe(bytes);
    }
    const newFolders = [...after.folders].filter((folder) => !before.folders.has(folder));
    expect(newFolders.filter((folder) => !LISTED_FOLDERS.has(folder)), 'folders created off the listed paths').toEqual([]);
    // The run counts only if init finished: each listed file is there.
    for (const file of LISTED_FILES) expect(after.files.has(file), `${file} is written`).toBe(true);
  });
});
