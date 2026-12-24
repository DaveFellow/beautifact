// `bf hook`: rebuilds the watched file an agent's tool call wrote. Its input is untrusted.
import { isAbsolute } from 'node:path';
import { build } from './build.js';
import { loadConfig } from './config.js';
import { insideRoot, isWatched } from './files.js';

/** The hook events of both agents. */
const EVENTS = new Set<unknown>(['PostToolUse', 'postToolUse', 'afterFileEdit']);

/** The tools that write a file. Cursor's `afterFileEdit` names no tool. */
const WRITE_TOOLS = new Set<unknown>(['Write', 'Edit', 'MultiEdit', 'StrReplace']);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The written path of a tool call, or undefined for any other input. */
function writtenPath(input: string): string | undefined {
  const call: unknown = JSON.parse(input);
  if (!isRecord(call) || !EVENTS.has(call['hook_event_name'])) return undefined;
  let path: unknown;
  if (call['hook_event_name'] === 'afterFileEdit') path = call['file_path'];
  else if (WRITE_TOOLS.has(call['tool_name']) && isRecord(call['tool_input'])) path = call['tool_input']['file_path'];
  return typeof path === 'string' ? path : undefined;
}

async function rebuild(root: string, input: string): Promise<void> {
  const path = writtenPath(input);
  if (path === undefined) return;
  const loaded = await loadConfig(root);
  if ('line' in loaded || loaded.config.mode !== 'auto') return;
  const file = insideRoot(root, path);
  if (file === undefined || !isWatched(file, loaded.config.watch)) return;
  await build({ root, files: [file] });
}

/**
 * Claude Code starts a hook in its current folder and names the project root in `CLAUDE_PROJECT_DIR`. An empty or
 * relative value is ignored.
 */
function projectRoot(cwd: string): string {
  const named = process.env['CLAUDE_PROJECT_DIR'];
  return named !== undefined && isAbsolute(named) ? named : cwd;
}

/** `bf hook`: rebuilds the written file and prints nothing, so the agent's context gains no text. It never throws. */
export async function runHook(cwd: string, input: string): Promise<void> {
  try {
    await rebuild(projectRoot(cwd), input);
  } catch {
    // The agent gets no error from the hook; `bf status` still shows a page that stayed stale.
  }
}
