import { isDeepStrictEqual } from 'node:util';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { linesAbout } from '../support/agents.js';
import { at, DENY_RULES, isRecord, makeRoot, readJson, runBfIn } from '../support/install.js';

const CLAUDE = '.claude/settings.json';
const CURSOR = '.cursor/hooks.json';
const OPENCODE = 'opencode.json';
const ANTIGRAVITY = '.agents/hooks.json';

const INSTALL = ['init', '--framework', 'none', '--mode', 'auto', '--agents', 'claude,cursor,opencode,antigravity', '--yes'];

/** The characters that could mislead an edit of JSON text. */
const unit = fc.constantFrom('{', '}', '[', ']', ',', ':', '"', '\\', '//', ' ', 'a', 'b');
const text = fc.string({ unit, maxLength: 6 });
const anyValue = fc.jsonValue({ stringUnit: unit, maxDepth: 2 });
const extra = fc.dictionary(text, anyValue, { maxKeys: 3 });
const list = fc.array(anyValue, { maxLength: 3 });

/** An object with random keys, and sometimes the keys init adds to, each with the kind it needs. */
const settings = (known: Record<string, fc.Arbitrary<unknown>>): fc.Arbitrary<Record<string, unknown>> =>
  fc.tuple(extra, fc.record(known, { requiredKeys: [] })).map(([other, own]) => ({ ...other, ...own }));

/** `value` as JSON text with `gap` between every two tokens, so an empty list reads `[<gap>]`. */
function spread(value: unknown, gap: string): string {
  if (Array.isArray(value)) return `[${gap}${value.map((item) => spread(item, gap)).join(`${gap},${gap}`)}${gap}]`;
  if (!isRecord(value)) return JSON.stringify(value);
  const members = Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}${gap}:${gap}${spread(item, gap)}`);
  return `{${gap}${members.join(`${gap},${gap}`)}${gap}}`;
}

const format = fc.constantFrom<(value: unknown) => string>(
  (value) => JSON.stringify(value),
  (value) => `${JSON.stringify(value, null, 2)}\n`,
  (value) => JSON.stringify(value, null, '\t'),
  (value) => `${JSON.stringify(value, null, 4).replace(/\n/g, '\r\n')}\r\n`,
  (value) => spread(value, ' '),
  (value) => spread(value, ' \n '),
);

const file = (known: Record<string, fc.Arbitrary<unknown>>): fc.Arbitrary<string> =>
  fc.tuple(settings(known), format).map(([value, write]) => write(value));

const files = fc.record({
  [CLAUDE]: file({ permissions: settings({ deny: list, allow: list }), hooks: settings({ PostToolUse: list }) }),
  [CURSOR]: file({ hooks: settings({ postToolUse: list, afterFileEdit: list }) }),
  [OPENCODE]: file({ permissions: list }),
  [ANTIGRAVITY]: file({ beautifact: settings({ PreToolUse: list }) }),
});

/** True when `now` still holds every key of `old` with its value, and every old list entry in the old order. */
function keeps(old: unknown, now: unknown): boolean {
  if (Array.isArray(old)) {
    if (!Array.isArray(now)) return false;
    let next = 0;
    for (const item of now) if (next < old.length && isDeepStrictEqual(item, old[next])) next += 1;
    return next === old.length;
  }
  if (!isRecord(old)) return isDeepStrictEqual(old, now);
  return isRecord(now) && Object.keys(old).every((key) => Object.hasOwn(now, key) && keeps(old[key], now[key]));
}

describe('Edited settings stay valid', () => {
  it('008-S08-T4.1 «Edited settings stay valid»', async () => {
    // Test 008-S08-T4.1 «Edited settings stay valid»: each file parses; every old key keeps its value, and every old list entry is still there, once the entries of init are left out
    await fc.assert(
      fc.asyncProperty(files, async (given) => {
        const { root } = makeRoot(given);

        const run = await runBfIn(root, INSTALL);

        expect(run.lines.filter((line) => line.startsWith('W-init')), 'W-init lines').toEqual([]);
        for (const [path, before] of Object.entries(given)) {
          const now = readJson(root, path);
          expect(now, `${path} parses`).toBeDefined();
          expect(keeps(JSON.parse(before), now), `${path} keeps every old value: ${root.text(path) ?? ''}`).toBe(true);
        }
      }),
      { numRuns: 25 },
    );
  }, 60_000);

  it('008-S08-T4.2 «Edited settings stay valid»', async () => {
    // Test 008-S08-T4.2 «Edited settings stay valid»: each file parses, and every value `JSON.parse` gave before is still there; either each deny rule is in the parsed `permissions.deny`, or the bytes are unchanged with exactly one `W-init` line
    const cases = [
      '{"permissions":{"allow":["Bash"]},"permissions":{"allow":["Edit"]}}',
      '{"permi\\u0073sions":{"allow":["Bash"]}}',
      '{"permissions":{"deny":[ \n ]}}',
      '{}',
    ];

    for (const given of cases) {
      const { root } = makeRoot({ [CLAUDE]: given });

      const run = await runBfIn(root, ['init', '--framework', 'none', '--mode', 'auto', '--agents', 'claude', '--yes']);

      const now = readJson(root, CLAUDE);
      expect(now, `${given}: the file parses`).toBeDefined();
      expect(keeps(JSON.parse(given), now), `${given}: every old value is still there`).toBe(true);
      const deny = at(now, 'permissions', 'deny');
      const added = Array.isArray(deny) && DENY_RULES.every((rule) => deny.includes(rule));
      const refused = root.text(CLAUDE) === given && linesAbout(run, 'W-init', CLAUDE).length === 1;
      expect(added || refused, `${given}: the rules are added, or the file is left with one warning`).toBe(true);
      expect(run.code, `${given}: exit code`).toBe(0);
    }
  });
});
