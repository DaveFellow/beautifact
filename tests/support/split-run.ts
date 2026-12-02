// Runs the `bf` command with its standard output and error stream kept apart. Test support only.
import { main } from '../../src/cli.js';
import type { Project } from './project.js';

export interface SplitRun {
  code: number;
  /** Lines printed to the standard output. */
  out: string[];
  /** Lines printed to the error stream. */
  err: string[];
  /** Every printed line, in order. */
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and keeps the standard output and the error stream apart. */
export async function runSplit(project: Project, argv: string[]): Promise<SplitRun> {
  const out: string[] = [];
  const err: string[] = [];
  const lines: string[] = [];
  const code = await main(argv, {
    cwd: project.root,
    out: (line) => {
      out.push(line);
      lines.push(line);
    },
    err: (line) => {
      err.push(line);
      lines.push(line);
    },
  });
  return { code, out, err, lines };
}

/** True when `text` names `word` as a whole word: no letter, digit, `_`, or `-` right before or after it. */
export function namesWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^A-Za-z0-9_-])${escaped}([^A-Za-z0-9_-]|$)`).test(text);
}

/** True when the line reads as a warning. Report codes and wording stay open, so this only looks for the usual markers. */
export function isWarningLine(line: string): boolean {
  return /^W-|warn/i.test(line);
}

/** True when the line reads as an error. Report codes and wording stay open, so this only looks for the usual markers. */
export function isErrorLine(line: string): boolean {
  return /^E-|error/i.test(line);
}
