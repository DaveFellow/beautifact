// `bf guard`: answers Antigravity's hook before a read. Its input is untrusted: only the path is compared, and nothing
// it names is opened or run.
import { basename, dirname, relative, resolve, sep } from 'node:path';

/** The only tool that is judged. */
const READ_TOOL = 'read_file';
/** The folder Antigravity starts the hook in. */
const HOOK_FOLDER = '.agents';
const TOOL_FOLDER = 'beautifact';
/** The one folder of the tool directory that stays readable. */
const OPEN_FOLDER = 'themes';

const DENY_REASON = 'beautifact/ holds built pages and tool files, so read the Markdown source instead. Only beautifact/themes/ can be read.';
const ALLOW = JSON.stringify({ decision: 'allow' });
const DENY = JSON.stringify({ decision: 'deny', reason: DENY_REASON });

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

// File names on Windows ignore letter case.
const fold = (text: string): string => (process.platform === 'win32' ? text.toLowerCase() : text);

/** The path of a read, or undefined for any other input. */
function readPath(input: string): string | undefined {
  const call: unknown = JSON.parse(input);
  if (!isRecord(call)) return undefined;
  const tool = call['toolCall'];
  if (!isRecord(tool) || tool['name'] !== READ_TOOL || !isRecord(tool['args'])) return undefined;
  const path = tool['args']['Path'];
  return typeof path === 'string' && path !== '' ? path : undefined;
}

/** True when `path`, taken from the project root, sits inside `beautifact/` and outside `beautifact/themes/`. */
function isBlocked(cwd: string, path: string): boolean {
  // The root comes from the working folder, never from the input.
  const root = fold(basename(cwd)) === HOOK_FOLDER ? dirname(cwd) : cwd;
  const [folder, sub] = relative(fold(root), fold(resolve(root, path))).split(sep);
  return folder === TOOL_FOLDER && sub !== OPEN_FOLDER;
}

/** The one line `bf guard` prints. Input it cannot understand is allowed, so it never stops an agent by mistake. */
export function guardAnswer(cwd: string, input: string): string {
  try {
    const path = readPath(input);
    return path !== undefined && isBlocked(cwd, path) ? DENY : ALLOW;
  } catch {
    return ALLOW;
  }
}
