// The theme folder. The build reads it as text and never runs it.
import { readdir, readFile, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTemplate } from './template.js';
import { damerauDistance } from './text.js';
import { linkedPart, realInsideRoot } from './files.js';
const THEME_NAME = /^[a-z][a-z0-9-]*$/;
const SHELL_FILE = 'theme.html';
const PAGE_CONTENT = '{{page.content}}';
function issue(note) {
    return { code: note.code, label: note.label, message: note.message, warning: note.warning };
}
function withCompiled(variant, compiled) {
    const choice = { variant };
    if (compiled !== undefined)
        choice.template = compiled;
    return choice;
}
/** Every event name the theme's templates attach, sorted so the same theme gives the same page bytes. */
export function themeEvents(theme) {
    const variations = [...theme.types.values()].flatMap((type) => [...type.variations.values()]);
    return [...new Set(variations.flatMap((variation) => [...(variation.compiled?.events ?? [])]))].sort();
}
/** The variation a hint uses: the named file, one edit away, or `default`. */
export function chooseVariation(theme, typeName, requested) {
    if (theme.missing)
        return { variant: 'default' };
    const type = theme.types.get(typeName);
    if (type === undefined)
        return { variant: 'default' };
    const compiledOf = (name) => type.variations.get(name)?.compiled;
    if (requested === undefined)
        return withCompiled('default', compiledOf('default'));
    const exact = type.variations.get(requested);
    if (exact !== undefined) {
        if (exact.compiled !== undefined)
            return withCompiled(requested, exact.compiled);
        return withCompiled('default', compiledOf('default'));
    }
    const near = [...type.variations.keys()].filter((name) => Math.abs(requested.length - name.length) <= 1 && damerauDistance(requested, name) === 1).sort();
    const only = near.length === 1 ? near[0] : undefined;
    if (only !== undefined) {
        const compiled = compiledOf(only);
        if (compiled !== undefined) {
            const choice = withCompiled(only, compiled);
            choice.fix = { from: requested, to: only };
            return choice;
        }
        return withCompiled('default', compiledOf('default'));
    }
    const choice = withCompiled('default', compiledOf('default'));
    choice.warning = near.length === 0 ? `${requested} is not a variation` : `${requested} (candidates: ${near.join(', ')})`;
    return choice;
}
async function readType(root, themeName, typeName, issues) {
    const folder = join(root, 'beautifact', 'themes', themeName, typeName);
    const variations = new Map();
    const entries = await readdir(folder, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.isSymbolicLink()) {
            issues.push({
                code: 'symlink',
                label: `beautifact/themes/${themeName}/${typeName}/${entry.name}`,
                message: 'is a symlink, so it is skipped',
                warning: true,
            });
            continue;
        }
        if (!entry.isFile() || !entry.name.endsWith('.html'))
            continue;
        const variation = entry.name.slice(0, -'.html'.length);
        if (!THEME_NAME.test(variation))
            continue;
        const file = `${typeName}/${variation}.html`;
        let parsed;
        try {
            parsed = parseTemplate(await readFile(join(folder, entry.name), 'utf8'), file);
        }
        catch {
            issues.push({ code: 'template', label: `${file}:1`, message: 'cannot be read', warning: false });
            variations.set(variation, {});
            continue;
        }
        for (const note of parsed.notes)
            issues.push(issue(note));
        const stored = {};
        if (parsed.compiled !== undefined)
            stored.compiled = parsed.compiled;
        if (parsed.description !== undefined)
            stored.description = parsed.description;
        variations.set(variation, stored);
    }
    return { variations };
}
function shellIssue(label, message) {
    return { code: 'theme', label, message, warning: false };
}
/** How many times `{{page.content}}` appears. Anything but one makes the shell unusable. */
function pageContentCount(text) {
    let count = 0;
    let from = 0;
    let at = text.indexOf(PAGE_CONTENT, from);
    while (at >= 0) {
        count += 1;
        from = at + PAGE_CONTENT.length;
        at = text.indexOf(PAGE_CONTENT, from);
    }
    return count;
}
/**
 * The text of `theme.html`, or undefined when the file is missing, skipped, or does not hold
 * `{{page.content}}` exactly once. The matching report line is added to `issues`.
 * A symlink is not read here: the folder walk already reported it.
 */
async function readShell(root, themeName, issues) {
    const relative = `beautifact/themes/${themeName}/${SHELL_FILE}`;
    if ((await linkedPart(root, relative)) !== undefined) {
        issues.push(shellIssue(themeName, `has no ${SHELL_FILE}`));
        return undefined;
    }
    const info = await lstat(join(root, relative)).catch(() => undefined);
    if (info === undefined || !info.isFile()) {
        issues.push(shellIssue(themeName, `has no ${SHELL_FILE}`));
        return undefined;
    }
    const text = await readFile(join(root, relative), 'utf8').catch(() => undefined);
    if (text === undefined) {
        issues.push(shellIssue(`${themeName} ${SHELL_FILE}`, 'cannot be read'));
        return undefined;
    }
    if (pageContentCount(text) !== 1) {
        issues.push(shellIssue(`${themeName} ${SHELL_FILE}`, `does not hold ${PAGE_CONTENT} exactly once`));
        return undefined;
    }
    return text;
}
async function readTheme(root, themeName) {
    const folder = join(root, 'beautifact', 'themes', themeName);
    const issues = [];
    const types = new Map();
    const entries = await readdir(folder, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.isSymbolicLink()) {
            issues.push({
                code: 'symlink',
                label: `beautifact/themes/${themeName}/${entry.name}`,
                message: 'is a symlink, so it is skipped',
                warning: true,
            });
            continue;
        }
        if (!entry.isDirectory() || !THEME_NAME.test(entry.name))
            continue;
        types.set(entry.name, await readType(root, themeName, entry.name, issues));
    }
    const theme = { missing: false, name: themeName, types, issues };
    const shell = await readShell(root, themeName, issues);
    if (shell !== undefined)
        theme.shell = shell;
    return theme;
}
/** The theme this build renders through. A folder that is not there gives a `missing` theme with its issue. */
export async function openTheme(root, name) {
    const issues = [];
    const path = `beautifact/themes/${name}`;
    let realDirectory = false;
    if (THEME_NAME.test(name)) {
        const linked = await linkedPart(root, path);
        if (linked !== undefined) {
            issues.push({ code: 'symlink', label: linked, message: 'is a symlink, so it is skipped', warning: true });
        }
        else {
            const info = await lstat(join(root, 'beautifact', 'themes', name)).catch(() => undefined);
            realDirectory = info !== undefined && info.isDirectory();
            if (realDirectory && !(await realInsideRoot(root, path))) {
                realDirectory = false;
                issues.push({ code: 'symlink', label: path, message: 'resolves outside the project root, so it is skipped', warning: true });
            }
        }
    }
    if (!realDirectory) {
        issues.push({ code: 'theme', label: name, message: 'has no folder', warning: false });
        return { missing: true, types: new Map(), issues };
    }
    return readTheme(root, name);
}
