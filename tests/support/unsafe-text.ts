// Generators and checks for text that could fake or hide a printed line. Test support only.
import fc from 'fast-check';

export const ESC = '\u001b';
export const BEL = '\u0007';

/** Bidi controls U+202A to U+202E and U+2066 to U+2069. */
export const BIDI = [0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069].map((code) =>
  String.fromCodePoint(code),
);

/** The line separator U+2028 and the paragraph separator U+2029. */
export const SEPARATORS = [' ', ' '];

/** True when `text` holds a bidi control from U+202A to U+202E or U+2066 to U+2069, U+2028, or U+2029. */
export function hasBidiOrSeparator(text: string): boolean {
  return [...text].some((char) => BIDI.includes(char) || SEPARATORS.includes(char));
}

/** Text mixing bidi controls, U+2028, and U+2029. */
export const bidiText = fc
  .array(fc.constantFrom(...BIDI, ...SEPARATORS), { minLength: 1, maxLength: 8 })
  .map((chars) => chars.join(''));

/** C0 controls from U+0001 to U+001F, except tab, LF, and CR. */
const c0 = fc
  .integer({ min: 0x01, max: 0x1f })
  .filter((code) => code !== 0x09 && code !== 0x0a && code !== 0x0d)
  .map((code) => String.fromCodePoint(code));
const del = fc.constant('\u007f');
const c1 = fc.integer({ min: 0x80, max: 0x9f }).map((code) => String.fromCodePoint(code));
const bidiOrSeparator = fc.constantFrom(...BIDI, ...SEPARATORS);
const csi = fc
  .tuple(fc.array(fc.integer({ min: 0, max: 99 }), { maxLength: 3 }), fc.constantFrom('A', 'B', 'K', 'J', 'm', 'H'))
  .map(([params, final]) => `${ESC}[${params.join(';')}${final}`);
const osc = fc.stringMatching(/^[a-z0-9 ]{0,8}$/).map((title) => `${ESC}]0;${title}${BEL}`);

/**
 * Text for inside a word: C0, DEL, C1, bidi controls, U+2028, U+2029, CSI, and OSC sequences.
 * It ends with a full `ESC [0m` sequence, so no lone ESC or C1 introducer in it can take
 * a letter of the word as the end of its sequence.
 */
export const unsafeText = fc
  .array(fc.oneof(c0, del, c1, bidiOrSeparator, csi, osc), { minLength: 1, maxLength: 8 })
  .map((pieces) => `${pieces.join('')}${ESC}[0m`);
