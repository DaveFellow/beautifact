// `bf hook`: rebuilds the watched file an agent's tool call wrote. Its input is untrusted.
import { buildDetailed } from './build.js';
import { loadConfig } from './config.js';
import { insideRoot, isWatched } from './files.js';
import { promptLines } from './prompt.js';

type Agent = 'claude' | 'cursor';

/** The event name tells which agent sent the call. */
const EVENTS = new Map<unknown, Agent>([
  ['PostToolUse', 'claude'],
  ['postToolUse', 'cursor'],
  ['afterFileEdit', 'cursor'],
]);

/** The tools that write a file. Cursor's `afterFileEdit` names no tool. */
const WRITE_TOOLS = new Set<unknown>(['Write', 'Edit', 'MultiEdit', 'StrReplace']);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The agent and the written path of a tool call, or undefined for any other input. */
function readCall(input: string): { agent: Agent; path: string } | undefined {
  const call: unknown = JSON.parse(input);
  if (!isRecord(call)) return undefined;
  const agent = EVENTS.get(call['hook_event_name']);
  if (agent === undefined) return undefined;
  let path: unknown;
  if (call['hook_event_name'] === 'afterFileEdit') path = call['file_path'];
  else if (WRITE_TOOLS.has(call['tool_name']) && isRecord(call['tool_input'])) path = call['tool_input']['file_path'];
  return typeof path === 'string' ? { agent, path } : undefined;
}

async function rebuildWritten(root: string, input: string): Promise<string[]> {
  const call = readCall(input);
  if (call === undefined) return [];
  const loaded = await loadConfig(root);
  if ('line' in loaded || loaded.config.mode !== 'auto') return [];
  const file = insideRoot(root, call.path);
  if (file === undefined || !isWatched(file, loaded.config.watch)) return [];
  const { failing } = await buildDetailed({ root, files: [file] });
  if (failing.length === 0) return [];
  const lines = promptLines(file, failing);
  if (call.agent === 'cursor') return lines;
  return [JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: lines.join('\n') } })];
}

/** The lines the hook prints: the practice prompt, or nothing. It never throws. */
export async function hookOutput(root: string, input: string): Promise<string[]> {
  try {
    return await rebuildWritten(root, input);
  } catch {
    // The agent gets no error from the hook; `bf status` still shows a page that stayed stale.
    return [];
  }
}
