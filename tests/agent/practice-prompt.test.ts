import { describe, expect, it } from 'vitest';
import { logLines } from '../support/outside-root.js';
import { makeProject, pagePathFor } from '../support/project.js';
import {
  blockLines,
  claudeCall,
  claudePrompt,
  cursorCall,
  cursorEdit,
  firstLine,
  MUST_TASK_CONFIG,
  NOTES_TAIL,
  runHook,
  SOURCE_P,
  stdoutOf,
} from '../support/hook.js';

const PAGE = pagePathFor('docs/login.md');

/** Source P with «Session timeout» hinted must, and a «Password reset» requirement that should be done. */
const SOURCE_P_TWO_MISSES = SOURCE_P.replace('<!-- bf:req.should x8r5 -->', '<!-- bf:req.must x8r5 -->').concat(`
### Requirement: Password reset
<!-- bf:req.should h6c4 -->
WHEN the user asks THE SYSTEM SHALL send a link
`);

describe('Practice prompt', () => {
  it('001-S03-T2.1 «Practice prompt lists only the failing block»', async () => {
    // Test 001-S03-T2.1 «Practice prompt lists only the failing block»: stdout is the one JSON object that holds the prompt, and nothing else; stderr is empty, and the exit code is 0; the prompt's first line names `docs/login.md`; the prompt has one block line, and it names `must-task` and `k7m2`; the prompt holds none of `x8r5`, `m4q1`, «Session timeout», or `30 min pass`
    const project = makeProject({ 'docs/login.md': SOURCE_P }, MUST_TASK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    const prompt = claudePrompt(run);
    expect(run.err, 'stderr').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
    expect(firstLine(prompt), 'first line of the prompt').toContain('docs/login.md');
    const blocks = blockLines(prompt);
    expect(blocks, 'block lines').toHaveLength(1);
    expect(blocks[0], 'the block line').toContain('must-task');
    expect(blocks[0], 'the block line').toContain('k7m2');
    for (const absent of ['x8r5', 'm4q1', 'Session timeout', '30 min pass']) {
      expect(prompt, `prompt holds ${absent}`).not.toContain(absent);
    }
  });

  it('001-S03-T2.2 «Practice prompt lists only the failing block»', async () => {
    // Test 001-S03-T2.2 «Practice prompt lists only the failing block»: `beautifact/docs/docs/login.html` is written; stdout holds no page markup: no `<html`, no `<article`, and no `<!DOCTYPE`
    const project = makeProject({ 'docs/login.md': SOURCE_P }, MUST_TASK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const stdout = stdoutOf(run).toLowerCase();
    for (const markup of ['<html', '<article', '<!doctype']) {
      expect(stdout, `stdout holds ${markup}`).not.toContain(markup);
    }
  });

  it('001-S03-T2.3 «Practice prompt lists only the failing block»', async () => {
    // Test 001-S03-T2.3 «Practice prompt lists only the failing block»: the prompt names `k7m2` and does not name «Notes»; `beautifact/build.log` holds a missing-hint line that names «Notes»
    const project = makeProject({ 'docs/login.md': `${SOURCE_P}${NOTES_TAIL}` }, MUST_TASK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    const prompt = claudePrompt(run);
    expect(prompt, 'prompt').toContain('k7m2');
    expect(prompt, 'prompt').not.toContain('Notes');
    const missing = logLines(project).filter((line) => /missing-hint/i.test(line) && line.includes('Notes'));
    expect(missing.length, 'missing-hint lines naming Notes in build.log').toBeGreaterThan(0);
  });

  it('001-S03-T2.4 «Subagent gets only the failing lines»', async () => {
    // Test 001-S03-T2.4 «Subagent gets only the failing lines»: stdout holds exactly one prompt; the prompt has exactly two block lines, one for `k7m2` and one for `x8r5`; the prompt holds neither `h6c4` nor «Password reset»
    const project = makeProject({ 'docs/login.md': SOURCE_P_TWO_MISSES }, MUST_TASK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    const prompt = claudePrompt(run);
    const blocks = blockLines(prompt);
    expect(blocks, 'block lines').toHaveLength(2);
    expect(blocks.filter((line) => line.includes('k7m2') && !line.includes('x8r5')), 'block lines for k7m2 only').toHaveLength(1);
    expect(blocks.filter((line) => line.includes('x8r5') && !line.includes('k7m2')), 'block lines for x8r5 only').toHaveLength(1);
    expect(prompt, 'prompt').not.toContain('h6c4');
    expect(prompt, 'prompt').not.toContain('Password reset');
  });

  it('001-S03-T2.5 «Practice prompt lists only the failing block»', async () => {
    // Test 001-S03-T2.5 «Practice prompt lists only the failing block»: each run's stdout is the plain prompt text, and its one block line names `must-task` and `k7m2`; stderr is empty, and the exit code is 0
    const calls: [string, (path: string) => string][] = [
      ['Cursor edit', cursorEdit],
      ['Cursor call', (path) => cursorCall(path)],
    ];
    for (const [label, call] of calls) {
      const project = makeProject({ 'docs/login.md': SOURCE_P }, MUST_TASK_CONFIG);

      const run = await runHook(project, call(project.path('docs/login.md')));

      const prompt = stdoutOf(run);
      expect(prompt.trimStart().startsWith('{'), `stdout is plain text, not a JSON object (${label})`).toBe(false);
      expect(firstLine(prompt), `first line of stdout (${label})`).toContain('docs/login.md');
      const blocks = blockLines(prompt);
      expect(blocks, `block lines (${label})`).toHaveLength(1);
      expect(blocks[0], `the block line (${label})`).toContain('must-task');
      expect(blocks[0], `the block line (${label})`).toContain('k7m2');
      expect(run.err, `stderr (${label})`).toEqual([]);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });
});
