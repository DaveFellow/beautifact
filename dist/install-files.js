// The files `bf init` writes: the config, the default theme, and each chosen agent's skills, modules, always-on line,
// hooks, and read guard. It adds to a file that already exists, keeps a theme file as it is, and never writes through a
// symlink. It deletes only what it generated: a module no type needs, and the skills and modules of a dropped agent.
import { readFileSync } from 'node:fs';
import { lstat, open, readdir, readFile, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { CONFIG_PATH } from './config.js';
import { linkedPart, MAX_BYTES, writeGuarded } from './files.js';
import { withEntry, withKey, withValue } from './json-insert.js';
import { BUILD_LINE, MAIN_SKILL, moduleMarker, THEMES_SKILL } from './skills.js';
import { errorMessage } from './text.js';
const ALWAYS_ON_LINE = 'Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.';
/** `.cursorignore` and `.geminiignore` exclude the content of the tool directory, then take the themes back. The order matters. */
const IGNORE_LINE = 'beautifact/*';
const THEMES_LINE = '!beautifact/themes/';
/** An earlier version wrote these. Each one still hides the themes, so init asks the person to remove it. */
const OLD_IGNORE_LINE = 'beautifact/';
const OLD_DENY_RULE = 'Read(./beautifact/**)';
/** The files of the tool directory, then each folder of built content. None of them covers `beautifact/themes/`. */
const DENY_RULES = [
    'Read(./beautifact/*.*)',
    'Read(./beautifact/docs/**)',
    'Read(./beautifact/history/**)',
    'Read(./beautifact/features/**)',
    'Read(./beautifact/node_modules/**)',
];
/** The default theme this package ships, beside the built code and the source code alike. */
const SHIPPED_THEME = new URL('../themes/default/', import.meta.url);
const SHIPPED_FILES = ['theme.html', ...['req', 'ac', 'sec', 'steps', 'diagram'].map((type) => `${type}/default.html`)];
/** Keeps a theme script's dependencies, when the project adds any, out of the project's own `package.json`. */
const TOOL_PACKAGE = '{\n  "private": true\n}\n';
// `npx` finds a project install, and `--no-install` stops it from downloading another package named `bf`.
const HOOK_COMMAND = 'npx --no-install bf hook';
const CLAUDE_HOOK = { matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command: HOOK_COMMAND }] };
const CURSOR_TOOL_HOOK = { matcher: 'Write|StrReplace|Edit', command: HOOK_COMMAND };
const CURSOR_EDIT_HOOK = { command: HOOK_COMMAND };
const CURSOR_HOOKS_VERSION = 1;
/** OpenCode's read rules. The last match wins, so the themes are allowed after the deny. */
const OPENCODE_DENY = { action: 'read', resource: 'beautifact/*', effect: 'deny' };
const OPENCODE_ALLOW = { action: 'read', resource: 'beautifact/themes/*', effect: 'allow' };
/** Antigravity's hook before a read. */
const GUARD_COMMAND = 'npx --no-install bf guard';
const GUARD_HOOK = { matcher: 'read_file', hooks: [{ type: 'command', command: GUARD_COMMAND, timeout: 10 }] };
/** The skills folder most agents read. They have no automatic rebuild. */
const SHARED_SKILLS = '.agents/skills';
const SKILL_NAMES = { main: 'beautifact', themes: 'beautifact-themes' };
/** The names init gives a module. Another file under `types/` is never looked at. */
const MODULE_NAME = /^[a-z][a-z0-9-]*\.md$/;
/** Where each agent reads its skills, and the instruction and settings files it uses. */
const AGENT_FILES = {
    claude: { skills: '.claude/skills', settings: ['CLAUDE.md', '.claude/settings.json'] },
    cursor: { skills: '.cursor/skills', settings: ['AGENTS.md', '.cursor/hooks.json', '.cursorignore'] },
    codex: { skills: SHARED_SKILLS, settings: ['AGENTS.md'] },
    gemini: { skills: SHARED_SKILLS, settings: ['GEMINI.md', '.geminiignore'] },
    copilot: { skills: SHARED_SKILLS, settings: ['AGENTS.md'] },
    opencode: { skills: SHARED_SKILLS, settings: ['AGENTS.md', 'opencode.json'] },
    antigravity: { skills: SHARED_SKILLS, settings: ['AGENTS.md', '.agents/hooks.json'] },
};
const skillFolders = (agents) => new Set(agents.map((agent) => AGENT_FILES[agent].skills));
const skillPath = (folder, name) => `${folder}/${name}/SKILL.md`;
const modulesFolder = (folder) => `${folder}/${SKILL_NAMES.main}/types`;
/** A file written only when it is missing, so an edited one is kept. */
const keepOr = (fresh) => (old) => old ?? Buffer.from(fresh());
/** A file init owns: every run writes it again. */
const rewrite = (text) => () => Buffer.from(text);
// latin1 maps each byte to one character, so the old bytes stay as they are. A leading BOM is not part of the first line.
const linesOf = (text) => text.replace(/^\xEF\xBB\xBF/, '').split('\n').map((line) => line.trimEnd());
/** Appends a line that the file does not hold yet, or does not hold below `after`. */
const addLine = (line, after) => (old) => {
    const text = old?.toString('latin1') ?? '';
    // A NUL byte means the file is not plain text, such as UTF-16.
    if (text.includes('\0'))
        return undefined;
    const held = linesOf(text);
    if (held.includes(line, after === undefined ? 0 : held.lastIndexOf(after) + 1))
        return old;
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const gap = text === '' || text.endsWith('\n') ? '' : eol;
    return Buffer.from(`${text}${gap}${line}${eol}`, 'latin1');
};
const ignoreChange = (old) => {
    const excluded = addLine(IGNORE_LINE)(old);
    return excluded === undefined ? undefined : addLine(THEMES_LINE, IGNORE_LINE)(excluded);
};
// A new file is written whole; an existing JSON file only gains what it lacks.
const addJson = (fresh, add) => (old) => {
    if (old === undefined)
        return Buffer.from(`${JSON.stringify(fresh, null, 2)}\n`);
    let text = old.toString('utf8');
    // Bytes that are not UTF-8 would not survive being written back.
    if (!Buffer.from(text).equals(old))
        return undefined;
    for (const step of add)
        text = text === undefined ? undefined : step(text);
    return text === undefined ? undefined : Buffer.from(text);
};
/** The settings passed `addJson`, so they parse and `permissions.deny` is a list. */
function oldDenyRule(content) {
    const settings = JSON.parse(content.toString('utf8').replace(/^\uFEFF/, ''));
    return settings.permissions.deny.includes(OLD_DENY_RULE) ? OLD_DENY_RULE : undefined;
}
const oldIgnoreLine = (content) => linesOf(content.toString('latin1')).includes(OLD_IGNORE_LINE) ? OLD_IGNORE_LINE : undefined;
/** True when the first line, after any BOM, is the marker of the module `file`. */
function isModule(bytes, file) {
    const first = bytes.toString('latin1').replace(/^\xEF\xBB\xBF/, '').split('\n', 1)[0];
    return first === moduleMarker(file) || first === `${moduleMarker(file)}\r`;
}
/** A module init owns. A file it did not generate, at the same path, is kept. */
const moduleFile = (folder, { file, text }) => ({
    path: `${modulesFolder(folder)}/${file}`,
    change: (old) => (old === undefined || isModule(old, file) ? Buffer.from(text) : undefined),
    refusal: 'was not generated by init, so it is left unchanged',
});
/** The default theme files and the tool directory's `package.json`. */
export function themeFiles() {
    return [
        ...SHIPPED_FILES.map((file) => ({
            path: `beautifact/themes/default/${file}`,
            change: keepOr(() => readFileSync(new URL(file, SHIPPED_THEME))),
        })),
        { path: 'beautifact/package.json', change: keepOr(() => TOOL_PACKAGE) },
    ];
}
/** The config file: written whole when it is missing, else only its `agents` value changes. */
export function configFile(config, agents, saved) {
    const add = addJson({ ...config, agents }, [(text) => withValue(text, 'agents', agents)]);
    return { path: CONFIG_PATH, change: (old) => (old !== undefined && isDeepStrictEqual(saved, agents) ? old : add(old)) };
}
function settingsFiles() {
    const claudeSettings = addJson({ permissions: { deny: DENY_RULES }, hooks: { PostToolUse: [CLAUDE_HOOK] } }, [
        ...DENY_RULES.map((rule) => (text) => withEntry(text, ['permissions', 'deny'], rule)),
        (text) => withEntry(text, ['hooks', 'PostToolUse'], CLAUDE_HOOK),
    ]);
    const cursorHooks = addJson({ version: CURSOR_HOOKS_VERSION, hooks: { postToolUse: [CURSOR_TOOL_HOOK], afterFileEdit: [CURSOR_EDIT_HOOK] } }, [
        (text) => withKey(text, 'version', CURSOR_HOOKS_VERSION),
        (text) => withEntry(text, ['hooks', 'postToolUse'], CURSOR_TOOL_HOOK),
        (text) => withEntry(text, ['hooks', 'afterFileEdit'], CURSOR_EDIT_HOOK),
    ]);
    const opencodeConfig = addJson({ permissions: [OPENCODE_DENY, OPENCODE_ALLOW] }, [
        (text) => withEntry(text, ['permissions'], OPENCODE_DENY),
        (text) => withEntry(text, ['permissions'], OPENCODE_ALLOW, OPENCODE_DENY),
    ]);
    const antigravityHooks = addJson({ beautifact: { PreToolUse: [GUARD_HOOK] } }, [
        (text) => withEntry(text, ['beautifact', 'PreToolUse'], GUARD_HOOK),
    ]);
    const line = addLine(ALWAYS_ON_LINE);
    return [
        { path: 'CLAUDE.md', change: line, marks: [ALWAYS_ON_LINE] },
        { path: 'AGENTS.md', change: line, marks: [ALWAYS_ON_LINE] },
        { path: 'GEMINI.md', change: line, marks: [ALWAYS_ON_LINE] },
        { path: '.claude/settings.json', change: claudeSettings, oldRule: oldDenyRule, marks: [HOOK_COMMAND, 'Read(./beautifact/'] },
        { path: '.cursor/hooks.json', change: cursorHooks, marks: [HOOK_COMMAND] },
        { path: '.cursorignore', change: ignoreChange, oldRule: oldIgnoreLine, marks: [IGNORE_LINE, THEMES_LINE] },
        { path: '.geminiignore', change: ignoreChange, oldRule: oldIgnoreLine, marks: [IGNORE_LINE, THEMES_LINE] },
        { path: 'opencode.json', change: opencodeConfig, marks: [OPENCODE_DENY.resource, OPENCODE_ALLOW.resource] },
        { path: '.agents/hooks.json', change: antigravityHooks, marks: [GUARD_COMMAND] },
    ];
}
/**
 * The files the chosen agents read: both skills, the modules, the always-on line, the hooks, and the read guard. `map`
 * ends the main skill.
 */
export function agentFiles(map, modules, agents) {
    const mainSkill = (folder) => rewrite([...MAIN_SKILL, ...(folder === SHARED_SKILLS ? [BUILD_LINE] : []), '', ...map, ''].join('\n'));
    const themesSkill = rewrite([...THEMES_SKILL, ''].join('\n'));
    const folders = [...skillFolders(agents)];
    const used = new Set(agents.flatMap((agent) => AGENT_FILES[agent].settings));
    return [
        ...folders.map((folder) => ({ path: skillPath(folder, SKILL_NAMES.main), change: mainSkill(folder) })),
        ...folders.map((folder) => ({ path: skillPath(folder, SKILL_NAMES.themes), change: themesSkill })),
        ...folders.flatMap((folder) => modules.map((module) => moduleFile(folder, module))),
        ...settingsFiles().filter(({ path }) => used.has(path)),
    ];
}
/** Deletes a file init generated. Returns the line to print: none when the file is not there. */
async function removeGenerated(root, path) {
    const warned = (why) => `W-init ${JSON.stringify(path)} ${why}`;
    try {
        const info = await lstat(join(root, path)).catch(() => undefined);
        if (info === undefined)
            return [];
        if ((await linkedPart(root, path)) !== undefined)
            return [warned('is or sits under a symlink, so it is not deleted')];
        if (!info.isFile())
            return [warned('is not a regular file, so it is not deleted')];
        if (info.nlink > 1)
            return [warned('has more than one hard link, so it is not deleted')];
        if (info.size > MAX_BYTES)
            return [warned('is larger than 5 MB, so it is not deleted')];
        await unlink(join(root, path));
        return [`deleted: ${path}`];
    }
    catch (error) {
        return [warned(`cannot be deleted (${errorMessage(error)})`)];
    }
}
/**
 * True when the file at `path` starts with the marker of the module `file`. It reads that line only. A link is followed
 * here, so that the person learns of an old module init will not delete.
 */
async function isGeneratedModule(root, path, file) {
    try {
        if (!(await stat(join(root, path))).isFile())
            return false;
        const handle = await open(join(root, path), 'r');
        try {
            // Room for a BOM and a CRLF line end, so a longer first line never reads as the marker.
            const head = Buffer.alloc(moduleMarker(file).length + 5);
            const { bytesRead } = await handle.read(head, 0, head.length, 0);
            return isModule(head.subarray(0, bytesRead), file);
        }
        finally {
            await handle.close();
        }
    }
    catch {
        return false;
    }
}
/** Deletes the modules init generated in a skills folder, except those named in `kept`. */
async function removeModules(root, folder, kept) {
    const types = modulesFolder(folder);
    const names = await readdir(join(root, types)).catch(() => []);
    const lines = [];
    for (const name of names) {
        const path = `${types}/${name}`;
        if (kept.has(name) || !MODULE_NAME.test(name) || !(await isGeneratedModule(root, path, name)))
            continue;
        lines.push(...(await removeGenerated(root, path)));
    }
    return lines;
}
/** Deletes, in each chosen agent's skills folder, the modules init generated that no type needs now. */
export async function removeOldModules(root, modules, agents) {
    const kept = new Set(modules.map(({ file }) => file));
    const lines = [];
    for (const folder of skillFolders(agents))
        lines.push(...(await removeModules(root, folder, kept)));
    return lines;
}
/** True when the file under the root is one init could have added to, and it holds one of `marks`. */
async function holds(root, path, marks) {
    if ((await linkedPart(root, path)) !== undefined)
        return false;
    const info = await lstat(join(root, path)).catch(() => undefined);
    if (info === undefined || !info.isFile() || info.size > MAX_BYTES)
        return false;
    const text = await readFile(join(root, path), 'utf8').catch(() => '');
    return marks.some((mark) => text.includes(mark));
}
/**
 * For the agents of `saved` that are not chosen: deletes the skills and modules no chosen agent reads, and names each
 * instruction or settings file no chosen agent uses that still holds what init added. Those files are left unchanged.
 */
export async function dropAgents(root, saved, chosen) {
    const dropped = [...new Set(saved)].filter((agent) => !chosen.includes(agent));
    const lines = [];
    const usedFolders = skillFolders(chosen);
    for (const folder of skillFolders(dropped)) {
        if (usedFolders.has(folder))
            continue;
        for (const name of Object.values(SKILL_NAMES))
            lines.push(...(await removeGenerated(root, skillPath(folder, name))));
        lines.push(...(await removeModules(root, folder, new Set())));
    }
    const used = new Set(chosen.flatMap((agent) => AGENT_FILES[agent].settings));
    for (const { path, marks } of settingsFiles()) {
        const owners = dropped.filter((agent) => AGENT_FILES[agent].settings.includes(path));
        if (owners.length === 0 || used.has(path) || !(await holds(root, path, marks)))
            continue;
        lines.push(`kept: ${path} still holds what init added for ${owners.join(', ')}`);
    }
    return lines;
}
/** Applies one change under the root. Returns the lines to print: none when the file already holds everything. */
export async function applyChange(root, { path, change, refusal, oldRule }) {
    const warned = (why) => `W-init ${JSON.stringify(path)} ${why}`;
    try {
        if ((await linkedPart(root, path)) !== undefined)
            return [warned('is or sits under a symlink, so it is not written')];
        const info = await lstat(join(root, path)).catch(() => undefined);
        if (info !== undefined && !info.isFile())
            return [warned('is not a regular file, so it is not written')];
        if (info !== undefined && info.size > MAX_BYTES)
            return [warned('is larger than 5 MB, so it is left unchanged')];
        const old = info === undefined ? undefined : await readFile(join(root, path));
        const next = change(old);
        if (next === undefined)
            return [warned(refusal ?? 'cannot be added to, so it is left unchanged')];
        const lines = [];
        if (old === undefined || !next.equals(old)) {
            // Writing a hard-linked file also changes it under its other name, which may be outside the project.
            if (info !== undefined && info.nlink > 1)
                return [warned('has more than one hard link, so it is left unchanged')];
            // A file or a link that appeared after the `lstat` makes `wx` fail, so it is neither overwritten nor followed.
            lines.push((await writeGuarded(root, path, next, info === undefined ? 'wx' : 'w')) ?? `wrote: ${path}`);
        }
        const rule = oldRule?.(next);
        if (rule !== undefined)
            lines.push(warned(`still holds ${rule}, which blocks beautifact/themes/, so remove that rule`));
        return lines;
    }
    catch (error) {
        return [warned(`cannot be written (${errorMessage(error)})`)];
    }
}
