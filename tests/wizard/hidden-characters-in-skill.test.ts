import { describe, expect, it } from 'vitest';
import { at, FRESH_INSTALL, isRecord, makeRoot, readJson, runBfIn, SKILLS } from '../support/install.js';

const CONFIG = 'beautyfact/config.json';

/** A tag character, a variation selector, a word joiner, and a supplementary variation selector. */
const HIDDEN = ['\u{E0041}', '\u{FE0F}', '\u{2060}', '\u{E0100}'];
const HIDDEN_NAME = `req${HIDDEN.join('')}`;

const codePoint = (char: string): string => `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase()}`;

describe('Hidden characters in the skill', () => {
  it('001-S04-T9.1 «Hidden characters stay out of the skill»', async () => {
    // Test 001-S04-T9.1 «Hidden characters stay out of the skill»: neither skill file holds any of those four characters (U+E0041, U+FE0F, U+2060, U+E0100); both skill files still name the type `req`, and the config keeps its bytes
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    const config = readJson(root, CONFIG);
    const types = at(config, 'types');
    expect(isRecord(config) && isRecord(types) && 'req' in types, 'the new config has the type req').toBe(true);
    if (!isRecord(config) || !isRecord(types)) return;
    const renamed = Object.fromEntries(Object.entries(types).map(([name, type]) => [name === 'req' ? HIDDEN_NAME : name, type]));
    root.write(CONFIG, `${JSON.stringify({ ...config, types: renamed }, null, 2)}\n`);
    const before = root.bytes(CONFIG);

    await runBfIn(root, FRESH_INSTALL);

    for (const skill of SKILLS) {
      const text = root.text(skill);
      expect(text, `${skill} exists`).toBeDefined();
      for (const char of HIDDEN) expect(text?.includes(char), `${skill} holds ${codePoint(char)}`).toBe(false);
      expect(text ?? '', `${skill} names the type req`).toMatch(/(?:^|\s)req(?:\s|$)/m);
    }
    expect(root.bytes(CONFIG), `${CONFIG} bytes`).toEqual(before);
  });
});
