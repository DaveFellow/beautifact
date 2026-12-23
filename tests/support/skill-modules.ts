// The map in the main skill, the module files under `types/`, and the themes that fill them. Test support only.
import { existsSync, readdirSync } from 'node:fs';
import { expect } from 'vitest';
import { linesOf } from './install.js';
import type { Project } from './project.js';

export const CLAUDE_FOLDER = '.claude/skills';
export const CURSOR_FOLDER = '.cursor/skills';
export const SHARED_FOLDER = '.agents/skills';
/** The skills folders of a fresh install without `--agents`. */
export const DEFAULT_FOLDERS = [CLAUDE_FOLDER, CURSOR_FOLDER] as const;

export const SHIPPED_TYPES = ['req', 'ac', 'sec', 'steps', 'diagram'] as const;

export const mainSkill = (folder: string): string => `${folder}/beautifact/SKILL.md`;
export const typesFolder = (folder: string): string => `${folder}/beautifact/types`;
export const modulePath = (folder: string, file: string): string => `${typesFolder(folder)}/${file}`;

/** The first line of the module `types/<file>`. */
export const marker = (file: string): string => `<!-- Written by bf init: types/${file}. Edits here are lost on the next run. -->`;

export const FLOW_DESCRIPTION = 'Boxes joined by arrows, for steps that happen in order.';
export const LAYERS_DESCRIPTION = 'Stacked bands, for parts that sit on each other.';
export const CODE_DESCRIPTION = 'A code sample.';

export const templatePath = (type: string, variation: string): string => `beautifact/themes/default/${type}/${variation}.html`;

/** Writes one template of the default theme, with or without a description. */
export function writeTemplate(root: Project, type: string, variation: string, description?: string): void {
  const metadata = description === undefined ? '' : `<!--\ndescription: ${description}\n-->\n`;
  root.write(templatePath(type, variation), `${metadata}<article>{{body}}</article>\n`);
}

/** The default theme gains `diagram/flow.html`, `diagram/layers.html`, and `code/default.html`. */
export function addDiagramTheme(root: Project): void {
  writeTemplate(root, 'diagram', 'flow', FLOW_DESCRIPTION);
  writeTemplate(root, 'diagram', 'layers', LAYERS_DESCRIPTION);
  writeTemplate(root, 'code', 'default', CODE_DESCRIPTION);
}

/** The default theme gains `risk/default.html` and `risk/high.html`. */
export function addRiskTheme(root: Project): void {
  writeTemplate(root, 'risk', 'default', 'A risk.');
  writeTemplate(root, 'risk', 'high', 'A high risk.');
}

/** `v001`, `v002`, and so on, which is also their legend order. */
export const variationNames = (count: number): string[] =>
  Array.from({ length: count }, (_, at) => `v${String(at + 1).padStart(3, '0')}`);

/** The module line of a variation that `addNoteTheme` adds. */
export const noteLine = (name: string): string => `- ${name}: Note variation ${name}.`;

/** The default theme gains the type `note`, with `count` variations besides `default`. */
export function addNoteTheme(root: Project, count: number): void {
  writeTemplate(root, 'note', 'default', 'A note.');
  for (const name of variationNames(count)) writeTemplate(root, 'note', name, `Note variation ${name}.`);
}

/** The text of a file init writes. Asserts it exists. */
export function written(root: Project, path: string): string {
  const text = root.text(path);
  expect(text, `${path} is written`).toBeTypeOf('string');
  return text ?? '';
}

/** The names inside a folder, sorted; none when the folder is not there. */
export const namesIn = (root: Project, folder: string): string[] =>
  existsSync(root.path(folder)) ? readdirSync(root.path(folder)).sort() : [];

/** How many lines a text has. A final newline does not start another line. */
export const lineCount = (text: string): number => text.replace(/\r?\n$/, '').split('\n').length;

/** The lines of a module that list a variation. */
export const variationLines = (text: string): string[] => linesOf(text).filter((line) => line.startsWith('- '));

const isMapLine = (line: string, type: string): boolean => new RegExp(`^- ${type}(?![A-Za-z0-9_-])`).test(line);

/** The lines of a skill that start `- <type>`. */
export const mapLines = (skill: string, type: string): string[] => linesOf(skill).filter((line) => isMapLine(line, type));

/** The skill text without the `- <type>` lines of `types`. */
export const outsideMap = (skill: string, types: readonly string[]): string =>
  linesOf(skill)
    .filter((line) => !types.some((type) => isMapLine(line, type)))
    .join('\n');

/** The module files a line names, in its order. */
export const namedModules = (line: string | undefined): string[] => line?.match(/types\/[a-z0-9-]+\.md/g) ?? [];
