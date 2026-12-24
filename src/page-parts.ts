// The pieces of one page. A run holds other pieces without copying them, so nested blocks cost their own size only, and
// the page is joined once. Each run knows its size, so a page over the limit stops as soon as it passes it.

/** The most bytes a page holds, in UTF-8. */
export const MAX_PAGE_BYTES = 50_000_000;

export class PageTooLarge extends Error {}

interface Run {
  readonly bytes: number;
  readonly pieces: readonly Html[];
}

/** A piece of a page. The empty piece is always `''`. */
export type Html = string | Run;

/** The size of a piece in UTF-8 bytes. */
export const byteSize = (html: Html): number => (typeof html === 'string' ? Buffer.byteLength(html) : html.bytes);

/** What `write` gives for each item, in order, with `separator` between two items. */
export function joined<T>(items: readonly T[], write: (item: T, at: number) => Html, separator = ''): Html {
  const pieces: Html[] = [];
  let bytes = 0;
  const add = (piece: Html): void => {
    if (piece === '') return;
    bytes += byteSize(piece);
    if (bytes > MAX_PAGE_BYTES) throw new PageTooLarge();
    pieces.push(piece);
  };
  items.forEach((item, at) => {
    if (at > 0) add(separator);
    add(write(item, at));
  });
  return pieces.length > 1 ? { bytes, pieces } : (pieces[0] ?? '');
}

export const concat = (...pieces: Html[]): Html => joined(pieces, (piece) => piece);

/** The whole text of a piece. It walks with a stack, so deep nesting stays off the call stack. */
export function textOf(html: Html): string {
  if (typeof html === 'string') return html;
  const texts: string[] = [];
  const stack: Html[] = [html];
  while (stack.length > 0) {
    const next = stack.pop() as Html;
    if (typeof next === 'string') texts.push(next);
    else for (let at = next.pieces.length - 1; at >= 0; at -= 1) stack.push(next.pieces[at] as Html);
  }
  return texts.join('');
}
