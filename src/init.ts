// `bf init`: finds the framework, settles the choices, and writes the config and the install files.
import { lstat, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { CONFIG_PATH, configText, createConfig, readCheckedConfig } from './config.js';
import { linkedPart } from './files.js';
import { applyChange, installChanges, type Change } from './install-files.js';
import type { CommandOutput, Config, Framework, InitOptions, Mode } from './types.js';

/** The frameworks init looks for, in the order it proposes them. */
const FRAMEWORKS: { id: Framework; folder: string; name: string }[] = [
  { id: 'openspec', folder: 'openspec', name: 'OpenSpec' },
  { id: 'speckit', folder: '.specify', name: 'Spec Kit' },
];

const DEFAULT_MODE: Mode = 'auto';
const MODE_QUESTION = `Mode, auto or manual? [${DEFAULT_MODE}] `;
const NO_ANSWER_LINE = 'init stopped: no usable answer, so nothing is written';

/** The framework the person confirms among those found, or «none»; undefined without a usable answer. */
async function chooseFramework(options: InitOptions): Promise<Framework | 'none' | undefined> {
  for (const { id, folder, name } of FRAMEWORKS) {
    const found = await stat(join(options.root, folder)).catch(() => undefined);
    if (found === undefined || !found.isDirectory()) continue;
    if (options.yes === true) return id;
    const answer = (await options.ask?.(`Use ${name}? [Y/n] `))?.trim().toLowerCase();
    if (answer === '' || answer === 'y' || answer === 'yes') return id;
    if (answer !== 'n' && answer !== 'no') return undefined;
  }
  return 'none';
}

async function chooseMode(options: InitOptions): Promise<Mode | undefined> {
  if (options.yes === true) return DEFAULT_MODE;
  const answer = (await options.ask?.(MODE_QUESTION))?.trim().toLowerCase();
  if (answer === '') return DEFAULT_MODE;
  return answer === 'auto' || answer === 'manual' ? answer : undefined;
}

/**
 * The config the install is made from: the one the project holds, which is kept as it is, or a new one from the flags
 * and the answers. A symlinked config counts as absent. A string is the one line that says why nothing is written.
 * A kept config has each tag that is not allowed replaced with `div` in memory, so the skill never holds its text.
 */
async function settleConfig(options: InitOptions): Promise<{ config: Config; kept: boolean } | string> {
  const linked = (await linkedPart(options.root, CONFIG_PATH)) !== undefined;
  if (!linked && (await lstat(join(options.root, CONFIG_PATH)).catch(() => undefined)) !== undefined) {
    const loaded = await readCheckedConfig(options.root);
    return 'line' in loaded ? loaded.line : { config: loaded.config, kept: true };
  }
  const framework = options.framework ?? (await chooseFramework(options));
  if (framework === undefined) return NO_ANSWER_LINE;
  const mode = options.mode ?? (await chooseMode(options));
  if (mode === undefined) return NO_ANSWER_LINE;
  return { config: createConfig({ framework, mode }), kept: false };
}

/** `bf init`: writes the config, the skill, the always-on line, and the hooks. Running it again re-syncs the skill. */
export async function init(options: InitOptions): Promise<CommandOutput> {
  const settled = await settleConfig(options);
  if (typeof settled === 'string') return { lines: [settled] };
  const { config, kept } = settled;
  const lines: string[] = [];
  const framework = FRAMEWORKS.find(({ id }) => id === config.framework);
  if (framework !== undefined) lines.push(`beautyfact never changes ${framework.name} files, so its commands and validation keep working.`);
  const differs =
    (options.framework !== undefined && options.framework !== (config.framework ?? 'none')) ||
    (options.mode !== undefined && options.mode !== config.mode);
  if (kept && differs) lines.push(`kept: ${CONFIG_PATH} already holds its own choices, so the flags change nothing`);

  const writeNew: Change = (old) => old ?? Buffer.from(configText(config));
  for (const [path, change] of [[CONFIG_PATH, writeNew] as const, ...installChanges(config)]) {
    const line = await applyChange(options.root, path, change);
    if (line !== undefined) lines.push(line);
  }
  return { lines };
}
