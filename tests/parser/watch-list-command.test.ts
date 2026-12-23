import { describe, expect, it } from 'vitest';
import { watchAdd, writeConfig, type Config } from '../../src/index.js';
import { makeProject, OPENSPEC_WATCH, type Project, SHARED_CONFIG } from '../support/project.js';

const CONFIG_PATH = 'beautifact/config.json';

function readConfig(project: Project): Record<string, unknown> {
  const text = project.text(CONFIG_PATH);
  expect(text, `${CONFIG_PATH} is written`).toBeTypeOf('string');
  const parsed: unknown = JSON.parse(text ?? '{}');
  return parsed as Record<string, unknown>;
}

function watchOf(project: Project): string[] {
  const watch = readConfig(project)['watch'];
  return Array.isArray(watch) ? watch.map(String) : [];
}

interface TwoRuns {
  project: Project;
  first: string[];
  second: string[];
  afterFirst: Buffer | undefined;
  afterSecond: Buffer | undefined;
}

async function addPlanTwice(): Promise<TwoRuns> {
  const project = makeProject({}, { ...SHARED_CONFIG, watch: [...OPENSPEC_WATCH] });
  const first = (await watchAdd({ root: project.root, pattern: 'docs/plan.md' })).lines;
  const afterFirst = project.bytes(CONFIG_PATH);
  const second = (await watchAdd({ root: project.root, pattern: 'docs/plan.md' })).lines;
  const afterSecond = project.bytes(CONFIG_PATH);
  return { project, first, second, afterFirst, afterSecond };
}

describe('Watch list command', () => {
  it('T12.1 the pattern is added once and a second run changes nothing', async () => {
    // Test T12.1 «Pattern is added once»: `watch` holds `docs/plan.md` exactly once, next to the two OpenSpec patterns; the config bytes after the second run equal the bytes after the first run
    const { project, afterFirst, afterSecond } = await addPlanTwice();

    const watch = watchOf(project);
    expect(watch.filter((pattern) => pattern === 'docs/plan.md')).toHaveLength(1);
    expect([...watch].sort()).toEqual([...OPENSPEC_WATCH, 'docs/plan.md'].sort());
    expect(afterSecond).toEqual(afterFirst);
  });

  it('T12.2 each watch add run prints one line', async () => {
    // Test T12.2 «Pattern is added once»: each run prints exactly one line
    const { first, second } = await addPlanTwice();

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
  });

  it('T12.3 watch add works in a config with no framework and keeps it absent', async () => {
    // Test T12.3 «Works with no framework»: `watch` holds exactly `docs/specs/*.md` and `docs/plan.md`; the config still has no `framework` key, and it has no `types` and no `practice`
    const { framework: _framework, ...noFramework } = SHARED_CONFIG;
    const config: Config = { ...noFramework, watch: ['docs/specs/*.md'] };
    const project = makeProject({}, config);

    await watchAdd({ root: project.root, pattern: 'docs/plan.md' });

    expect([...watchOf(project)].sort()).toEqual(['docs/plan.md', 'docs/specs/*.md']);
    const keys = Object.keys(readConfig(project));
    expect(keys).not.toContain('framework');
    expect(keys).not.toContain('types');
    expect(keys).not.toContain('practice');
  });

  it('T12.4 the config writer leaves out framework when none is chosen', async () => {
    // Test T12.4 «Config has no framework when none is chosen»: the written file has no `framework` key: not `null`, not `""`, and not `"none"`
    const project = makeProject();
    project.remove(CONFIG_PATH);

    await writeConfig(project.root, { framework: 'none', watch: ['docs/specs/*.md'] });

    const written = readConfig(project);
    expect(Object.keys(written)).not.toContain('framework');
    expect(project.text(CONFIG_PATH)).not.toMatch(/"framework"/);
  });
});
