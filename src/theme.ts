// The theme folder. The build reads it as text and never runs it.
import { readdir, readFile, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTemplate, type Compiled, type TemplateNote } from './template.js';
import { cleanLine, damerauDistance, dataText } from './text.js';
import { linkedPart, realInsideRoot } from './files.js';

const THEME_NAME = /^[a-z][a-z0-9-]*$/;
const SHELL_FILE = 'theme.html';
const PAGE_CONTENT = '{{page.content}}';
/** The most characters of a description that reach a skill, a module, or the legend. */
const DESCRIPTION_LIMIT = 300;
/** Hidden characters of a description that `dataText` leaves in. */
const MORE_HIDDEN = /[\u{1bca0}-\u{1bca3}\u{fff0}-\u{fff8}]/gu;

export interface ThemeIssue {
  code: string;
  label: string;
  message: string;
  warning: boolean;
}

interface VariationFile {
  compiled?: Compiled;
  /** The `description` of the file's metadata comment. */
  description?: string;
}

export interface ThemeType {
  variations: Map<string, VariationFile>;
}

/** A theme the build will render. `missing` means the named folder is not there. */
export interface ActiveTheme {
  missing: boolean;
  types: Map<string, ThemeType>;
  issues: ThemeIssue[];
  /** The theme folder name, when the folder was read. */
  name?: string;
  /** `theme.html` when it holds `{{page.content}}` exactly once. */
  shell?: string;
  /** The template files whose description was cut at the limit. */
  cutDescriptions?: string[];
}

/** What the block renders through. No `template` means a plain `div`. */
export interface ThemeView {
  variant: string;
  template?: Compiled;
}

export interface VariationChoice {
  variant: string;
  template?: Compiled;
  fix?: { from: string; to: string };
  warning?: string;
}

function issue(note: TemplateNote): ThemeIssue {
  return { code: note.code, label: note.label, message: note.message, warning: note.warning };
}

function withCompiled(variant: string, compiled: Compiled | undefined): VariationChoice {
  const choice: VariationChoice = { variant };
  if (compiled !== undefined) choice.template = compiled;
  return choice;
}

/** Every event name the theme's templates attach, sorted so the same theme gives the same page bytes. */
export function themeEvents(theme: ActiveTheme): string[] {
  const variations = [...theme.types.values()].flatMap((type) => [...type.variations.values()]);
  return [...new Set(variations.flatMap((variation) => [...(variation.compiled?.events ?? [])]))].sort();
}

/** The variation a hint uses: the named file, one edit away, or `default`. */
export function chooseVariation(theme: ActiveTheme, typeName: string, requested: string | undefined): VariationChoice {
  if (theme.missing) return { variant: 'default' };
  const type = theme.types.get(typeName);
  if (type === undefined) return { variant: 'default' };
  const compiledOf = (name: string): Compiled | undefined => type.variations.get(name)?.compiled;
  if (requested === undefined) return withCompiled('default', compiledOf('default'));
  const exact = type.variations.get(requested);
  if (exact !== undefined) {
    if (exact.compiled !== undefined) return withCompiled(requested, exact.compiled);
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

/** The warning for a theme file whose link check fails. */
function uncheckedIssue(label: string): ThemeIssue {
  return { code: 'symlink', label, message: 'cannot be checked for a symlink, so it is skipped', warning: true };
}

/** A description as an agent reads it: cleaned, then cut at the limit, counted in whole characters. */
function readDescription(written: string): { text: string; cut: boolean } {
  const characters = Array.from(cleanLine(dataText(written.replace(MORE_HIDDEN, ''))));
  return { text: characters.slice(0, DESCRIPTION_LIMIT).join(''), cut: characters.length > DESCRIPTION_LIMIT };
}

async function readType(root: string, themeName: string, typeName: string, issues: ThemeIssue[], cut: string[]): Promise<ThemeType> {
  const folder = join(root, 'beautifact', 'themes', themeName, typeName);
  const variations = new Map<string, VariationFile>();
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
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const variation = entry.name.slice(0, -'.html'.length);
    if (!THEME_NAME.test(variation)) continue;
    const file = `${typeName}/${variation}.html`;
    const path = `beautifact/themes/${themeName}/${file}`;
    if ((await linkedPart(root, path)) !== undefined) {
      issues.push(uncheckedIssue(path));
      continue;
    }
    let parsed: ReturnType<typeof parseTemplate>;
    try {
      parsed = parseTemplate(await readFile(join(folder, entry.name), 'utf8'), file);
    } catch {
      issues.push({ code: 'template', label: `${file}:1`, message: 'cannot be read', warning: false });
      variations.set(variation, {});
      continue;
    }
    for (const note of parsed.notes) issues.push(issue(note));
    const stored: VariationFile = {};
    if (parsed.compiled !== undefined) stored.compiled = parsed.compiled;
    if (parsed.description !== undefined) {
      const description = readDescription(parsed.description);
      stored.description = description.text;
      if (description.cut) cut.push(path);
    }
    variations.set(variation, stored);
  }
  return { variations };
}

function shellIssue(label: string, message: string): ThemeIssue {
  return { code: 'theme', label, message, warning: false };
}

/** How many times `{{page.content}}` appears. Anything but one makes the shell unusable. */
function pageContentCount(text: string): number {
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
async function readShell(root: string, themeName: string, issues: ThemeIssue[]): Promise<string | undefined> {
  const relative = `beautifact/themes/${themeName}/${SHELL_FILE}`;
  if ((await linkedPart(root, relative)) !== undefined) {
    // A real symlink already has its line from the folder walk, so only a failed check adds one here.
    if (!issues.some((found) => found.label === relative)) issues.push(uncheckedIssue(relative));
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

async function readTheme(root: string, themeName: string): Promise<ActiveTheme> {
  const folder = join(root, 'beautifact', 'themes', themeName);
  const issues: ThemeIssue[] = [];
  const types = new Map<string, ThemeType>();
  const cutDescriptions: string[] = [];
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
    if (!entry.isDirectory() || !THEME_NAME.test(entry.name)) continue;
    types.set(entry.name, await readType(root, themeName, entry.name, issues, cutDescriptions));
  }
  const theme: ActiveTheme = { missing: false, name: themeName, types, issues, cutDescriptions };
  const shell = await readShell(root, themeName, issues);
  if (shell !== undefined) theme.shell = shell;
  return theme;
}

/** The theme this build renders through. A folder that is not there gives a `missing` theme with its issue. */
export async function openTheme(root: string, name: string): Promise<ActiveTheme> {
  const issues: ThemeIssue[] = [];
  const path = `beautifact/themes/${name}`;
  let realDirectory = false;
  if (THEME_NAME.test(name)) {
    const linked = await linkedPart(root, path);
    if (linked !== undefined) {
      issues.push({ code: 'symlink', label: linked, message: 'is a symlink, so it is skipped', warning: true });
    } else {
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
