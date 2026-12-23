// The agents `bf init` installs for: their names, how a list of them is read, and how one is found in a project.
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Agent } from './types.js';

/** In the order init names them. The first one found in a project is suggested. */
export const AGENTS: readonly Agent[] = ['claude', 'cursor', 'codex', 'gemini', 'copilot', 'opencode', 'antigravity'];

/** What `--yes` installs for when no choice is given or saved. */
export const DEFAULT_AGENTS: readonly Agent[] = ['claude', 'cursor'];

/** The files and folders that show an agent is used here. `AGENTS.md` and `.agents/skills/` are shared, so they name none. */
const MARKERS: Record<Agent, string[]> = {
  claude: ['.claude', 'CLAUDE.md'],
  cursor: ['.cursor'],
  codex: ['.codex'],
  gemini: ['GEMINI.md', '.gemini'],
  copilot: ['.github/copilot-instructions.md'],
  opencode: ['opencode.json', '.opencode'],
  antigravity: ['.agents/hooks.json'],
};

export const isAgent = (name: unknown): name is Agent => (AGENTS as readonly unknown[]).includes(name);

/** True for a saved `agents` value init can use: a list that holds agent names only, and at least one. */
export const isAgentList = (value: unknown): value is Agent[] => Array.isArray(value) && value.length > 0 && value.every(isAgent);

/** The names of a comma-separated list, as given and without repeats, or the first name that is not an agent. */
export function parseAgents(text: string): { agents: Agent[] } | { unknown: string } {
  const agents = new Set<Agent>();
  for (const name of text.split(',').map((part) => part.trim())) {
    if (name === '') continue;
    if (!isAgent(name)) return { unknown: name };
    agents.add(name);
  }
  return { agents: [...agents] };
}

/** The first agent the project shows a sign of, or `claude`. */
export async function suggestedAgent(root: string): Promise<Agent> {
  for (const agent of AGENTS) {
    for (const marker of MARKERS[agent]) {
      if ((await stat(join(root, marker)).catch(() => undefined)) !== undefined) return agent;
    }
  }
  return 'claude';
}
