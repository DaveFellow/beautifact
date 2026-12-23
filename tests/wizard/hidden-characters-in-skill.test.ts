import { describe, expect, it } from 'vitest';
import { FRESH_INSTALL, makeRoot, runBfIn, SKILLS } from '../support/install.js';

const CONFIG = 'beautifact/config.json';
const REQ = 'beautifact/themes/default/req/default.html';

/** A tag character, a variation selector, a word joiner, and a supplementary variation selector. */
const HIDDEN = ['\u{E0041}', '\u{FE0F}', '\u{2060}', '\u{E0100}'];
const [TAG, SELECTOR, JOINER, SUPPLEMENT] = HIDDEN as [string, string, string, string];
const DESCRIPTION = `A${TAG} careful${SELECTOR} requirement${JOINER} shown${SUPPLEMENT} here.`;

const codePoint = (char: string): string => `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase()}`;

describe('Hidden characters in the skill', () => {
  it('001-S04-T9.1 «Hidden characters stay out of the skill»', async () => {
    // Test 001-S04-T9.1 «Hidden characters stay out of the skill»: with those four characters (U+E0041, U+FE0F, U+2060, U+E0100) in the description of `req`, neither skill file holds any of them; both skill files still name the type `req` with the visible words; the theme file and the config keep their bytes
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    root.write(REQ, `<!--\ndescription: ${DESCRIPTION}\n-->\n<article class="card">{{body}}</article>\n`);
    const theme = root.bytes(REQ);
    const config = root.bytes(CONFIG);

    await runBfIn(root, FRESH_INSTALL);

    for (const skill of SKILLS) {
      const text = root.text(skill);
      expect(text, `${skill} exists`).toBeDefined();
      for (const char of HIDDEN) expect(text?.includes(char), `${skill} holds ${codePoint(char)}`).toBe(false);
      expect(text ?? '', `${skill} names req with its description`).toMatch(/\breq\b.*A\s*careful\s*requirement\s*shown\s*here/);
    }
    expect(root.bytes(REQ), `${REQ} bytes`).toEqual(theme);
    expect(root.bytes(CONFIG), `${CONFIG} bytes`).toEqual(config);
  });
});
