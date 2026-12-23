// Reads the commands of `INSTALL.md` and `README.md`. Test support only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';
import { REPO } from './package-repo.js';

/** The repository link of the guides. */
const REPOSITORY = 'git+https://github.com/DaveFellow/beautifact.git';

/** A document of the repository, with `\n` line ends. */
export function document(name: 'INSTALL.md' | 'README.md'): string {
  return readFileSync(join(REPO, name), 'utf8').replaceAll('\r\n', '\n');
}

export interface Block {
  language: string;
  body: string;
  /** Where the opening fence starts in the text. */
  at: number;
}

export function blocksOf(text: string): Block[] {
  const fence = /^([ \t]*)(`{3,})([\w-]*)[^\n]*\n([\s\S]*?)^\1\2[ \t]*$/gm;
  return [...text.matchAll(fence)].map((match) => ({ language: match[3] ?? '', body: match[4] ?? '', at: match.index }));
}

/** The command lines of the shell blocks, in order. PowerShell variants are left out. */
export function commandsOf(text: string): string[] {
  return blocksOf(text)
    .filter((block) => block.language === 'sh' || block.language === '')
    .flatMap((block) => block.body.split('\n'))
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

export const isInstall = (command: string): boolean => /^npm(\.cmd)? (install|i)\b/.test(command);

export const isNpmrcCommand = (command: string): boolean => /^node -e .*allow-git/.test(command);

/** `INSTALL.md` as its part before the «Update» heading, and its «Update» section. */
export function guideParts(): { install: string; update: string } {
  const text = document('INSTALL.md');
  const start = /^## Update\b.*$/m.exec(text)?.index ?? text.length;
  const rest = text.slice(start);
  const end = rest.slice(3).search(/^## /m);
  return { install: text.slice(0, start), update: end === -1 ? rest : rest.slice(0, end + 3) };
}

/** The one `node -e` command of `INSTALL.md` that contains `allow-git`. */
export function npmrcCommand(): string {
  const found = [...new Set(commandsOf(document('INSTALL.md')).filter(isNpmrcCommand))];
  expect(found, 'INSTALL.md has one `node -e` command that contains `allow-git`').toHaveLength(1);
  return found[0] ?? '';
}

/** Every `npm install` command of `text` that names a `git+https://` link, in blocks and in inline code. */
export function linkCommands(text: string): { command: string; links: string[] }[] {
  return [...text.matchAll(/\bnpm(?:\.cmd)? (?:install|i)\b[^\n`]*git\+https:\/\/[^\n`]*/g)].map(([found]) => ({
    command: found.trim(),
    links: found.match(/git\+https:\/\/[^\s"'`)]+/g) ?? [],
  }));
}

/** `command` with the repository link of the guides replaced by `url`. No other remote link may stay. */
export function atOrigin(command: string, url: string): string {
  const local = command.replaceAll(REPOSITORY, `git+${url}`);
  // A link that stays would reach the network.
  expect(local, 'the command installs from the repository link').toContain(`git+${url}`);
  expect(local, 'the command names no other remote').not.toMatch(/https:|github|git@|ssh:/);
  return local;
}
