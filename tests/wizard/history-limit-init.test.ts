import { describe, expect, it } from 'vitest';
import { makeRoot, readJson, runBfIn } from '../support/install.js';

const CONFIG = 'beautifact/config.json';

describe('History limit at init', () => {
  it('008-S05-T5.2 «New project gets a limit»', async () => {
    // Test 008-S05-T5.2 «New project gets a limit»: in both configs `history` is the number `15`
    const flagged = makeRoot({}).root;
    const answered = makeRoot().root;

    await runBfIn(flagged, ['init', '--framework', 'none', '--mode', 'auto', '--yes']);
    await runBfIn(answered, ['init'], 'y\nauto\nclaude\ncursor\n');

    expect(readJson(flagged, CONFIG), 'config from flags').toMatchObject({ history: 15 });
    expect(readJson(answered, CONFIG), 'config from answers').toMatchObject({ history: 15 });
  });

  it('008-S05-T5.3 «New project gets a limit»', async () => {
    // Test 008-S05-T5.3 «New project gets a limit»: `agents` is saved; the first config still has no `history` key, and the second still holds `40`
    const existing = { mode: 'auto', watch: ['docs/*.md'] };
    const unlimited = makeRoot({ [CONFIG]: `${JSON.stringify(existing, null, 2)}\n` }).root;
    const limited = makeRoot({ [CONFIG]: `${JSON.stringify({ ...existing, history: 40 }, null, 2)}\n` }).root;

    await runBfIn(unlimited, ['init', '--agents', 'claude,codex']);
    await runBfIn(limited, ['init', '--agents', 'claude,codex']);

    expect(readJson(unlimited, CONFIG)).toMatchObject({ agents: ['claude', 'codex'] });
    expect(readJson(unlimited, CONFIG)).not.toHaveProperty('history');
    expect(readJson(limited, CONFIG)).toMatchObject({ agents: ['claude', 'codex'], history: 40 });
  });
});
