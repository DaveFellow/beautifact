import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { logLines } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { HOOK_CONFIG, NOTES_TAIL, pause, waitFor } from '../support/hook.js';
import { whileWatching, writeFromAnotherProcess } from '../support/watcher.js';

const PAGE = pagePathFor('docs/login.md');
const SESSION_SOURCE = '## Session timeout\n<!-- bf:sec x8r5 -->\n';

describe('File watcher: bursts, nested folders, and the project root', () => {
  it('001-S03-T4.8 «A burst of writes rebuilds once»', async () => {
    // Test 001-S03-T4.8 «A burst of writes rebuilds once»: `beautifact/build.log` holds exactly one new missing-hint line that names «Notes».
    const source = `${LOGIN_SOURCE}${NOTES_TAIL}`;
    const project = makeProject({ 'docs/login.md': source }, HOOK_CONFIG);
    await build({ root: project.root, files: ['docs/login.md'] });
    const notesLines = (): string[] => logLines(project).filter((line) => /missing-hint/i.test(line) && line.includes('Notes'));
    const before = notesLines().length;

    await whileWatching(project, async () => {
      for (const minutes of [1, 2, 3, 4, 5]) {
        writeFileSync(project.path('docs/login.md'), source.replace('15 min', `${minutes} min`));
        await pause(20);
      }
      await pause(2000);
    });

    expect(notesLines().length - before, 'new missing-hint lines naming Notes in build.log').toBe(1);
  }, 20_000);

  it('001-S03-T4.9 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.9 «Archive is rebuilt by the watcher»: within `2 s`, `beautifact/docs/docs/archive/2026-12-04-login/spec.html` exists and holds `x8r5`.
    const project = makeProject(
      { 'docs/login.md': LOGIN_SOURCE, 'tmp/2026-12-04-login/spec.md': SESSION_SOURCE },
      { ...HOOK_CONFIG, watch: ['docs/**/*.md'] },
    );
    mkdirSync(project.path('docs/archive'));
    const archivedPage = pagePathFor('docs/archive/2026-12-04-login/spec.md');

    await whileWatching(project, async () => {
      renameSync(project.path('tmp/2026-12-04-login'), project.path('docs/archive/2026-12-04-login'));

      const built = await waitFor(() => project.text(archivedPage)?.includes('x8r5') ?? false);
      expect(built, `${archivedPage} exists and holds x8r5 within 2 s`).toBe(true);
    });
  }, 20_000);

  it('001-S03-T4.10 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.10 «Archive is rebuilt by the watcher»: within `2 s`, `beautifact/docs/docs/specs/login.html` holds `30 min` and not `15 min`.
    const project = makeProject({ 'docs/specs/login.md': LOGIN_SOURCE }, { ...HOOK_CONFIG, watch: ['docs/**/*.md'] });
    await build({ root: project.root, files: ['docs/specs/login.md'] });
    const nestedPage = pagePathFor('docs/specs/login.md');

    await whileWatching(project, async () => {
      writeFromAnotherProcess(project.path('docs/specs/login.md'), LOGIN_SOURCE.replace('15 min', '30 min'));

      const rebuilt = await waitFor(() => {
        const html = project.text(nestedPage) ?? '';
        return html.includes('30 min') && !html.includes('15 min');
      });
      expect(rebuilt, `${nestedPage} holds 30 min and not 15 min within 2 s`).toBe(true);
    });
  }, 20_000);

  it('001-S03-T4.11 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.11 «Archive is rebuilt by the watcher»: within `2 s`, `beautifact/docs/docs/login.html` holds `30 min`.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    await build({ root: project.root, files: ['docs/login.md'] });

    await whileWatching(project, async () => {
      rmSync(project.path('docs'), { recursive: true, force: true });
      await pause(500);
      project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

      const rebuilt = await waitFor(() => project.text(PAGE)?.includes('30 min') ?? false);
      expect(rebuilt, `${PAGE} holds 30 min within 2 s`).toBe(true);
    });
  }, 20_000);

  it('001-S03-T4.12 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.12 «Archive is rebuilt by the watcher»: within `2 s`, `beautifact/docs/notes.html` exists and holds `x8r5`.
    const project = makeProject({}, { ...HOOK_CONFIG, watch: ['*.md'] });
    const notesPage = pagePathFor('notes.md');

    await whileWatching(project, async () => {
      writeFileSync(project.path('notes.md'), SESSION_SOURCE);

      const built = await waitFor(() => project.text(notesPage)?.includes('x8r5') ?? false);
      expect(built, `${notesPage} exists and holds x8r5 within 2 s`).toBe(true);
    });
  }, 20_000);
});
