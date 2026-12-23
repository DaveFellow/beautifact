// Reads `.github/workflows/install.yml` as data, and applies the GitHub rules the tests need. Test support only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';
import { REPO } from './package-repo.js';
import { readYaml } from './workflow-yaml.js';

export type Mapping = Record<string, unknown>;

/** `value` as a mapping. Anything else is an empty one. */
export const mapping = (value: unknown): Mapping =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Mapping) : {};

/** A scalar as text. Anything else is `''`. */
export const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';

export function installWorkflow(): Mapping {
  return mapping(readYaml(readFileSync(join(REPO, '.github', 'workflows', 'install.yml'), 'utf8')));
}

/** The job `name`, which must exist. */
export function jobOf(workflow: Mapping, name: string): Mapping {
  const job = mapping(workflow['jobs'])[name];
  expect(job, `the workflow has a \`${name}\` job`).toBeDefined();
  return mapping(job);
}

export function stepsOf(job: Mapping): Mapping[] {
  const steps = job['steps'];
  return Array.isArray(steps) ? steps.map(mapping) : [];
}

export function needsOf(job: Mapping): string[] {
  const needs = job['needs'];
  if (needs === undefined) return [];
  return (Array.isArray(needs) ? needs : [needs]).map(text);
}

/** Every combination of the job's matrix. A job without a matrix has one empty combination. */
export function combinationsOf(job: Mapping): Mapping[] {
  const matrix = mapping(mapping(job['strategy'])['matrix']);
  const { include, exclude, ...vectors } = matrix;
  const keys = Object.keys(vectors);
  let original: Mapping[] = keys.length === 0 ? [] : [{}];
  for (const key of keys) {
    const values = vectors[key];
    expect(Array.isArray(values), `matrix.${key} is a list`).toBe(true);
    original = original.flatMap((combination) => (values as unknown[]).map((value) => ({ ...combination, [key]: value })));
  }
  const excluded = Array.isArray(exclude) ? exclude.map(mapping) : [];
  original = original.filter((combination) => !excluded.some((entry) => Object.entries(entry).every(([key, value]) => combination[key] === value)));

  // An `include` entry joins every original combination whose original values it keeps, or else becomes a new one.
  const merged = original.map((combination) => ({ ...combination }));
  const added: Mapping[] = [];
  for (const entry of Array.isArray(include) ? include.map(mapping) : []) {
    let joined = false;
    original.forEach((combination, index) => {
      if (Object.entries(entry).some(([key, value]) => key in combination && combination[key] !== value)) return;
      Object.assign(merged[index] ?? {}, entry);
      joined = true;
    });
    if (!joined) added.push({ ...entry });
  }
  const all = [...merged, ...added];
  return all.length === 0 ? [{}] : all;
}

/** `value` with each `${{ matrix.<key> }}` replaced by the value of `combination`. */
export function inMatrix(value: unknown, combination: Mapping): string {
  return text(value).replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_all, key: string) => text(combination[key]));
}

/**
 * The expression of an `if` value. A value with `${{ }}` must be that one expression and nothing else, not even
 * a newline: GitHub joins any other text to the result, and a non-empty string is true.
 */
export function conditionOf(value: unknown): string {
  const raw = text(value);
  if (!raw.includes('${{')) return raw.trim();
  expect(raw, 'the condition is one `${{ }}` expression with nothing outside it').toMatch(/^\$\{\{(?:(?!\$\{\{|\}\})[\s\S])*\}\}$/);
  return raw.slice('${{'.length, -'}}'.length).trim();
}

/** True when a step with this `if` runs for `combination`. */
export function runsFor(step: Mapping, combination: Mapping): boolean {
  if (step['if'] === undefined) return true;
  const condition = conditionOf(step['if']);
  const readable = /^(!?)\s*matrix\.([\w-]+)(?:\s*(==|!=)\s*'?([\w.-]*)'?)?$/;
  expect(condition, 'a step condition on a matrix value').toMatch(readable);
  const [, not, key = '', operator, wanted = ''] = readable.exec(condition) ?? [];
  const value = combination[key];
  if (operator !== undefined) return (text(value) === wanted) === (operator === '==');
  const truthy = value !== undefined && value !== null && value !== false && value !== 0 && value !== '';
  return truthy === (not !== '!');
}

/**
 * A workflow path or command with a fixed spelling for the runner's temporary folder and for the workspace. Only the
 * `${{ }}` forms count: GitHub expands them everywhere, but a shell variable depends on the shell, and `with` has none.
 */
function samePlaces(value: string): string {
  return value.replace(/\$\{\{\s*runner\.temp\s*\}\}/g, '<temp>').replace(/\$\{\{\s*github\.workspace\s*\}\}/g, '.');
}

/** A folder path, without quotes, a leading `./`, or a trailing `/`. It holds no variable. */
export function folderPath(value: string): string {
  const folder = samePlaces(value)
    .trim()
    .replace(/["']/g, '')
    .replaceAll('\\', '/')
    .replace(/^(\.\/)+/, '')
    .replace(/(?<=.)\/+$/, '');
  expect(folder, 'a folder is a plain path, or starts from a `${{ }}` form').not.toMatch(/[$%]/);
  return folder;
}

/** The command lines of a `run` text. */
export function commandsOf(run: string): string[] {
  return samePlaces(run)
    .replace(/\\\r?\n/g, ' ')
    .split(/\r?\n|&&|;/)
    .map((command) => command.trim())
    .filter((command) => command !== '' && !command.startsWith('#'));
}

/** The first step that runs `node scripts/<script> <folder>`: its position and that folder. */
export function scriptStep(steps: Mapping[], script: string): { index: number; folder: string } | undefined {
  const call = new RegExp(`^node\\s+(?:\\./)?scripts/${script.replaceAll('.', '\\.')}\\s+(.+)$`);
  for (const [index, step] of steps.entries()) {
    for (const command of commandsOf(text(step['run']))) {
      const match = call.exec(command);
      if (match !== null) return { index, folder: folderPath(match[1] ?? '') };
    }
  }
  return undefined;
}

/** Fails unless the `run` text of a script step is one command, so that nothing after it can hide its failure. */
export function expectOneCommand(step: Mapping | undefined): void {
  expect(text(step?.['run']).trim(), 'the script step holds one command and nothing else').not.toMatch(/[;&|\r\n]/);
}

/** The positions of the steps that use the action `actions/<name>`. */
export function actionSteps(steps: Mapping[], name: string): number[] {
  return steps.flatMap((step, index) => (text(step['uses']).startsWith(`actions/${name}@`) ? [index] : []));
}
