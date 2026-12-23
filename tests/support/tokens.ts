// A token count with no tokenizer dependency. Test support only.

/** The larger of words plus punctuation marks, and characters divided by 4, rounded up. */
export function tokenCount(text: string): number {
  const parts = text.match(/\w+|[^\w\s]/g)?.length ?? 0;
  return Math.max(parts, Math.ceil(text.length / 4));
}
