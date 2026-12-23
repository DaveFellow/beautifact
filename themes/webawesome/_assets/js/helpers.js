// Runs in the browser after the page is parsed. The build never runs it.
// It does what a template cannot: it reads Markdown the parser leaves as text, picks a color from a value,
// and builds the navigation. Without it, the page is still complete and readable.
// The scripts in this folder share their top-level names, and `start.js` runs last.
'use strict';

const page = document.querySelector('wa-page');
const main = document.querySelector('main');

const all = (selector, root = main) => [...root.querySelectorAll(selector)];

function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== false) element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children);
  return element;
}
const icon = (name, label) => make('wa-icon', { name, label });
const isBlank = (node) => node.nodeType === Node.TEXT_NODE && node.data.trim() === '';
const isEmpty = (element) => [...element.childNodes].every(isBlank);
const EMOJI_ONLY = /^\s*(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{FE0F}\u{200D}]\s*)+$/u;
const startsWithEmoji = (element) => /^\s*\p{Extended_Pictographic}/u.test(element.textContent);

/**
 * Moves the bold text that opens `nodes` into an empty label, with the emoji before it, such as «📌 Decision:».
 * The parser finds a bold label only at the very start of an item, so an emoji or `[x]` hides it.
 * Returns the bold text in lower case, or null when nothing moved.
 */
function liftLead(label, nodes) {
  const [first, second] = [...nodes].filter((node) => node !== label && !isBlank(node) && !node.slot && !node.classList?.contains('bf-mark'));
  const emoji = first?.nodeType === Node.TEXT_NODE && EMOJI_ONLY.test(first.data) ? first : null;
  const strong = emoji === null ? first : second;
  if (!isEmpty(label) || strong?.nodeName !== 'STRONG') return null;
  const name = strong.textContent.trim().toLowerCase();
  label.append(...(emoji === null ? [] : [emoji]), ...strong.childNodes);
  strong.remove();
  return name;
}

const TITLES = 'h1, h2, h3, h4, h5, h6, .bf-fold-title';
/** A folded list item has no level, so it stays out of the outline. */
const levelOf = (title) => Number(title.getAttribute('aria-level') ?? (/^H\d$/.test(title.tagName) ? title.tagName[1] : 6));

// ---------- Values that pick a color ----------

const TONES = {
  must: 'danger', should: 'warning', could: 'brand', wont: 'neutral',
  added: 'success', modified: 'brand', renamed: 'brand', removed: 'danger',
  accepted: 'success', approved: 'success', done: 'success', archived: 'success',
  'in progress': 'brand', active: 'brand', review: 'warning', blocked: 'danger', rejected: 'danger',
  blocking: 'danger', critical: 'danger', high: 'danger', major: 'warning', medium: 'warning', minor: 'brand',
  low: 'neutral', nit: 'neutral', open: 'warning', fixed: 'success', proposed: 'brand',
  get: 'brand', post: 'success', put: 'warning', patch: 'warning', delete: 'danger',
  new: 'success', changed: 'brand', deleted: 'danger',
};
const toneOf = (text) => TONES[text.trim().toLowerCase()] ?? 'neutral';
// «And» and «But» continue the step before them, so they keep a quiet color.
const FIELD_TONES = { given: 'neutral', when: 'brand', then: 'success' };

function setTones() {
  all('[data-tone]').forEach((badge) => badge.setAttribute('variant', toneOf(badge.dataset.tone)));
  all('.bf-ac [data-field]').forEach((step) => {
    const target = step.matches('wa-timeline-item') ? step : step.querySelector('wa-tag');
    target?.setAttribute('variant', FIELD_TONES[step.dataset.field] ?? 'neutral');
  });
}
