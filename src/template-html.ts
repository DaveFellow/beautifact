// How a browser reads the HTML of a template, by parse5: where a tag ends, where its attribute names are, where raw
// content ends, and which content is SVG or MathML. parse5 only reads text here. It sees a `{{ }}` part only in a
// script, where the part is ordinary text.
import { foreignContent, html, parseFragment, Tokenizer, TokenizerMode, type Token } from 'parse5';

type Mode = (typeof TokenizerMode)[keyof typeof TokenizerMode];

/**
 * The HTML elements whose content a browser can read as text, not as markup.
 * A browser with scripts off reads `noscript` as markup, so the template reader checks it both ways.
 */
const RAW_CONTENT: ReadonlyMap<string, Mode> = new Map<string, Mode>([
  ['iframe', TokenizerMode.RAWTEXT],
  ['noembed', TokenizerMode.RAWTEXT],
  ['noframes', TokenizerMode.RAWTEXT],
  ['noscript', TokenizerMode.RAWTEXT],
  ['script', TokenizerMode.SCRIPT_DATA],
  ['style', TokenizerMode.RAWTEXT],
  ['textarea', TokenizerMode.RCDATA],
  ['title', TokenizerMode.RCDATA],
  ['xmp', TokenizerMode.RAWTEXT],
]);

// Overrides protected methods of parse5, so recheck it when the `parse5` pin in `package.json` changes.
class NameTokenizer extends Tokenizer {
  /** Where each attribute name starts and ends. Repeated names are included, which a tag token drops. */
  readonly names = new Map<number, number>();
  private nameStart = 0;

  protected override _createAttr(first: string): void {
    super._createAttr(first);
    this.nameStart = this.preprocessor.offset;
  }

  protected override _leaveAttrName(): void {
    this.names.set(this.nameStart, this.preprocessor.offset);
    super._leaveAttrName();
  }
}

/** The next `{{` at or after `from` that is not written as `\{{`. */
function nextPlaceholder(source: string, from: number): number {
  let at = source.indexOf('{{', from);
  while (at > 0 && source.charAt(at - 1) === '\\') at = source.indexOf('{{', at + 2);
  return at;
}

/** Text of the same length and lines as a `{{ }}` part. A block part is space, so it can stand between attributes. */
function filler(placeholder: string): string {
  const block = /^[#/:]/.test(placeholder.slice(2, -2).trim());
  return placeholder.replace(/[^\r\n]/g, block ? ' ' : 'x');
}

/** The first start or end tag that parse5 finds from `from`, reading in `mode`. Offsets count from `from`. */
function firstTag(source: string, from: number, mode: Mode, lastStartTag: string): { token?: Token.TagToken; names: ReadonlyMap<number, number> } {
  const found: { token?: Token.TagToken } = {};
  const tag = (token: Token.TagToken): void => {
    found.token = token;
    tokenizer.pause();
  };
  const ignore = (): void => undefined;
  const tokenizer: NameTokenizer = new NameTokenizer(
    { sourceCodeLocationInfo: true },
    {
      onStartTag: tag,
      onEndTag: tag,
      onComment: ignore,
      onDoctype: ignore,
      onEof: ignore,
      onCharacter: ignore,
      onNullCharacter: ignore,
      onWhitespaceCharacter: ignore,
    },
  );
  tokenizer.state = mode;
  tokenizer.lastStartTagName = lastStartTag;
  // A script is copied as written, so its `{{ }}` parts are ordinary text.
  const hide = mode !== TokenizerMode.SCRIPT_DATA;
  let at = from;
  // Fed in pieces, so only the text up to the tag is read.
  while (found.token === undefined) {
    const start = hide ? nextPlaceholder(source, at) : -1;
    const close = start < 0 ? -1 : source.indexOf('}}', start + 2);
    if (close < 0) {
      tokenizer.write(source.slice(at), true);
      break;
    }
    tokenizer.write(source.slice(at, start), false);
    tokenizer.write(filler(source.slice(start, close + 2)), false);
    at = close + 2;
  }
  return { ...found, names: tokenizer.names };
}

/** The start tag at `from`, with each attribute name as `start → end`. It has no token when it never closes. */
export function readStartTag(source: string, from: number): { token?: Token.TagToken; attributeEnds: ReadonlyMap<number, number> } {
  const { token, names } = firstTag(source, from, TokenizerMode.DATA, '');
  const attributeEnds = new Map([...names].map(([start, end]) => [from + start, from + end]));
  return token === undefined ? { attributeEnds } : { token, attributeEnds };
}

/** `raw`, the text between the quotes of an attribute, as a browser reads it: character references are decoded. */
export function decodeAttribute(raw: string): string {
  if (!raw.includes('&')) return raw;
  const element = parseFragment(`<a x="${raw.replace(/"/g, '&#34;')}"></a>`).childNodes[0];
  return element !== undefined && 'attrs' in element ? (element.attrs[0]?.value ?? '') : '';
}

export function hasRawContent(tag: string): boolean {
  return RAW_CONTENT.has(tag.toLowerCase());
}

/** Where the end tag of the raw content that starts at `from` is, or undefined when it has none. */
export function rawContentEnd(source: string, from: number, tag: string): number | undefined {
  const name = tag.toLowerCase();
  const start = firstTag(source, from, RAW_CONTENT.get(name) ?? TokenizerMode.RAWTEXT, name).token?.location?.startOffset;
  return start === undefined ? undefined : from + start;
}

/** True when `token` ends the SVG or MathML content it is written in, as `<div>` does in `<svg>`. */
export function leavesForeignContent(parent: html.NS, token: Token.TagToken): boolean {
  return parent !== html.NS.HTML && foreignContent.causesExit(token);
}

/** The namespace of the content of the element that `token` starts, written in content of the namespace `parent`. */
export function contentNamespace(parent: html.NS, token: Token.TagToken): html.NS {
  let own = parent;
  if (token.tagName === 'svg') own = html.NS.SVG;
  else if (token.tagName === 'math') own = html.NS.MATHML;
  if (own === html.NS.SVG) foreignContent.adjustTokenSVGTagName(token);
  return foreignContent.isIntegrationPoint(token.tagID, own, token.attrs) ? html.NS.HTML : own;
}
