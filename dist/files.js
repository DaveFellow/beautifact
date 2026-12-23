// Finds the watched files of a project and names a source's page.
import { lstat, mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
const SKIPPED = new Set(['node_modules', '.git', 'beautifact']);
/** The path as the project writes it: forward slashes, no leading `./`. */
export function normalizePath(path) {
    return path.replace(/\\/g, '/').replace(/^\.\//, '');
}
/** The path relative to the project root, or undefined when it resolves outside the root. */
export function insideRoot(root, path) {
    // A backslash counts as a separator, and a path that keeps `.` or `..` is refused.
    const plain = path.replace(/\\/g, '/');
    if ((isAbsolute(path) ? plain : plain.replace(/^\.\//, '')).split('/').some((part) => part === '.' || part === '..'))
        return undefined;
    const rel = relative(resolve(root), resolve(root, path));
    if (rel === '' || rel === '..' || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel))
        return undefined;
    return normalizePath(rel);
}
/** The error line for a path that resolves outside the project root. */
export function outsideLine(path) {
    return `E-path-outside-root "${path.replace(/"/g, '\\"')}" resolves outside the project root`;
}
/** The warning line for a watched file that resolves outside the project root, so it is skipped. */
export function refusedWatchedLine(path) {
    return `W-path "${path.replace(/"/g, '\\"')}" resolves outside the project root, so it is skipped`;
}
/** The page path for a source path, both relative to the project root. */
export function pagePathFor(source) {
    return `beautifact/docs/${source.replace(/\.md$/, '')}.html`;
}
// Parses a run of glob text: `**/` (any folders, or none), `*` (any characters but a slash), and plain characters.
function parseRun(text) {
    const nodes = [];
    for (let i = 0; i < text.length; i += 1) {
        if (text.startsWith('**/', i)) {
            if (nodes.at(-1)?.kind !== 'skip')
                nodes.push({ kind: 'skip' });
            i += 2;
        }
        else if (text.charAt(i) === '*') {
            if (nodes.at(-1)?.kind !== 'star')
                nodes.push({ kind: 'star' });
        }
        else
            nodes.push({ kind: 'char', char: text.charAt(i) });
    }
    return nodes;
}
/** A watch pattern (star, double star plus slash, and braces) as a test over a whole path. It throws for a pattern that is not a valid glob. */
export function globMatcher(pattern) {
    if (pattern === '' || pattern.includes('?'))
        throw new SyntaxError(`invalid glob ${JSON.stringify(pattern)}`);
    const nodes = [];
    let at = 0;
    while (at < pattern.length) {
        const open = pattern.indexOf('{', at);
        const close = pattern.indexOf('}', at);
        if (open < 0 && close < 0) {
            nodes.push(...parseRun(pattern.slice(at)));
            break;
        }
        if (open < 0 || close < open)
            throw new SyntaxError(`invalid glob ${JSON.stringify(pattern)}`);
        const end = pattern.indexOf('}', open);
        if (end < 0 || pattern.slice(open + 1, end).includes('{'))
            throw new SyntaxError(`invalid glob ${JSON.stringify(pattern)}`);
        nodes.push(...parseRun(pattern.slice(at, open)));
        nodes.push({ kind: 'alt', choices: pattern.slice(open + 1, end).split(',').map(parseRun) });
        at = end + 1;
    }
    // Each node maps the set of path positions reached so far to the positions it can reach, in one pass over the path.
    const step = (list, from, path) => {
        let now = from;
        for (const node of list) {
            const next = new Array(path.length + 1).fill(false);
            if (node.kind === 'char') {
                for (let i = 0; i < path.length; i += 1)
                    if (now[i] === true && path.charAt(i) === node.char)
                        next[i + 1] = true;
            }
            else if (node.kind === 'star') {
                let live = false;
                for (let i = 0; i <= path.length; i += 1) {
                    if (now[i] === true)
                        live = true;
                    if (live)
                        next[i] = true;
                    if (path.charAt(i) === '/')
                        live = false;
                }
            }
            else if (node.kind === 'skip') {
                let seen = false;
                for (let i = 0; i <= path.length; i += 1) {
                    if (seen && path.charAt(i - 1) === '/')
                        next[i] = true;
                    if (now[i] === true) {
                        seen = true;
                        next[i] = true;
                    }
                }
            }
            else {
                for (const choice of node.choices)
                    step(choice, now, path).forEach((reached, i) => (next[i] = next[i] === true || reached));
            }
            now = next;
        }
        return now;
    };
    return (path) => {
        const start = new Array(path.length + 1).fill(false);
        start[0] = true;
        return step(nodes, start, path)[path.length] === true;
    };
}
/** True for a folder that is never searched or watched, such as the tool directory. */
export function isSkippedFolder(name) {
    return SKIPPED.has(name);
}
/** True when a path, relative to the root, is one the watch list names. No file is read. */
export function isWatched(path, patterns) {
    return !path.split('/').slice(0, -1).some(isSkippedFolder) && patterns.some((pattern) => globMatcher(pattern)(path));
}
async function walk(root, folder, found) {
    const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
        const path = folder === '' ? entry.name : `${folder}/${entry.name}`;
        if (entry.isDirectory()) {
            if (!SKIPPED.has(entry.name))
                await walk(root, path, found);
        }
        else
            found.push(path);
    }
}
/** Every file under `root` that one of the patterns names, sorted. */
export async function watchedFiles(root, patterns) {
    const matchers = patterns.map(globMatcher);
    const all = [];
    await walk(root, '', all);
    return all.filter((path) => matchers.some((matches) => matches(path))).sort();
}
/** True when the path, with its symlinks followed, stays inside the project root. */
export async function realInsideRoot(root, path) {
    try {
        return insideRoot(await realpath(root), await realpath(join(root, path))) !== undefined;
    }
    catch {
        return false;
    }
}
/** The warning line for a symlink that is skipped. */
export function symlinkLine(path, why) {
    return `W-symlink ${JSON.stringify(path)} ${why}`;
}
/** The first part of `path`, from the root down, that is a symlink, or undefined when none is. */
export async function linkedPart(root, path) {
    const parts = normalizePath(path).split('/');
    if (parts.some((part) => part === '.' || part === '..'))
        return normalizePath(path);
    for (let count = 1; count <= parts.length; count += 1) {
        const part = parts.slice(0, count).join('/');
        const stat = await lstat(join(root, part)).catch(() => undefined);
        if (stat === undefined)
            return undefined;
        if (stat.isSymbolicLink())
            return part;
    }
    return undefined;
}
/** The warning line for a write that would pass through a symlink, or undefined when every path is safe to write. */
async function blockedWrite(root, ...paths) {
    for (const path of paths) {
        if ((await linkedPart(root, path)) !== undefined)
            return symlinkLine(path, 'is or sits under a symlink, so it is not written');
    }
    return undefined;
}
/** Writes a file under the root, never through a symlink. `a` appends, and `wx` only creates. Returns the warning line when it is skipped. */
export async function writeGuarded(root, path, data, flag = 'w') {
    const blocked = await blockedWrite(root, path);
    if (blocked !== undefined)
        return blocked;
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), data, { flag });
    return undefined;
}
/** The most bytes of a source, a registry, or a config that a command reads. */
export const MAX_BYTES = 5_000_000;
/** The wording of a warning for a tool file that is, or sits under, a symlink. */
export const LINK_WORDS = 'is or sits under a symlink, so it is not read or written';
/** Adds `line` unless `seen` already holds it. */
export function pushOnce(lines, line, seen) {
    if (line === undefined || seen.has(line))
        return;
    seen.add(line);
    lines.push(line);
}
/** How deep arrays and objects nest in JSON text. Strings are skipped, so it is one pass and needs no parse. */
export function jsonDepth(text) {
    let depth = 0;
    let deepest = 0;
    for (let i = 0; i < text.length; i += 1) {
        const char = text.charAt(i);
        if (char === '"') {
            i += 1;
            while (i < text.length && text.charAt(i) !== '"')
                i += text.charAt(i) === '\\' ? 2 : 1;
        }
        else if (char === '{' || char === '[') {
            depth += 1;
            if (depth > deepest)
                deepest = depth;
        }
        else if (char === '}' || char === ']')
            depth -= 1;
    }
    return deepest;
}
/** JSON nests no deeper than this in a config or a registry. */
export const MAX_JSON_DEPTH = 64;
/** The bytes of a source file, or the one warning line that says why it is skipped. */
export async function readSource(root, path) {
    const skipped = (why) => ({ line: `W-source ${JSON.stringify(path)} ${why}` });
    const outside = { line: symlinkLine(path, 'resolves outside the project root, so it is skipped') };
    if ((await lstat(join(root, path)).catch(() => undefined)) === undefined)
        return skipped('does not exist, so it is skipped');
    if (!(await realInsideRoot(root, path)))
        return outside;
    const info = await stat(join(root, path)).catch(() => undefined);
    if (info === undefined || !info.isFile())
        return skipped('is not a regular file, so it is skipped');
    if (info.size > MAX_BYTES)
        return skipped('is larger than 5 MB, so it is skipped');
    try {
        return { bytes: await readFile(join(root, path)) };
    }
    catch {
        return skipped('cannot be read, so it is skipped');
    }
}
