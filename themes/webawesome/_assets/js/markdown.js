// Reads the Markdown the parser leaves as text.
'use strict';

// ---------- Markdown the parser leaves as text ----------

const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

/** The children of a paragraph as lines of cells. A pipe inside code or a link is not a separator. */
function tableRows(paragraph) {
  const rows = [[new DocumentFragment()]];
  const cell = () => rows.at(-1).at(-1);
  for (const node of paragraph.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE) {
      cell().append(node.cloneNode(true));
      continue;
    }
    for (const part of node.data.split(/(\n|\\\||\|)/)) {
      if (part === '\n') rows.push([new DocumentFragment()]);
      else if (part === '|') rows.at(-1).push(new DocumentFragment());
      else if (part !== '') cell().append(part === '\\|' ? '|' : part);
    }
  }
  return rows.map((row) => {
    const cells = [...row];
    if (cells.length > 1 && cells[0].textContent.trim() === '') cells.shift();
    if (cells.length > 1 && cells.at(-1).textContent.trim() === '') cells.pop();
    return cells;
  });
}

function readTable(paragraph) {
  const lines = paragraph.textContent.split('\n');
  if (lines.length < 2 || !lines[0].includes('|') || !SEPARATOR.test(lines[1])) return;
  const [head, , ...body] = tableRows(paragraph);
  const row = (cells, tag) => make('tr', {}, ...head.map((_, at) => make(tag, tag === 'th' ? { scope: 'col' } : {}, cells[at] ?? '')));
  const table = make('table', {}, make('thead', {}, row(head, 'th')), make('tbody', {}, ...body.map((cells) => row(cells, 'td'))));
  paragraph.replaceWith(make('wa-scroller', { class: 'bf-table' }, table));
}

const ALERTS = {
  note: ['brand', 'circle-info'], tip: ['success', 'lightbulb'], important: ['brand', 'circle-exclamation'],
  warning: ['warning', 'triangle-exclamation'], caution: ['danger', 'circle-exclamation'],
};

const STEP = /^(given|when|then|and|but):?$/i;

/** A list of **WHEN** and **THEN** lines outside a scenario block gets the same rows as one, so older specs read well without hints. */
function readScenarios() {
  for (const list of all('ul')) {
    const steps = [...list.children].map((item) => [...item.childNodes].find((node) => !isBlank(node)));
    if (steps.length === 0 || !steps.every((step) => step?.nodeName === 'STRONG' && STEP.test(step.textContent.trim()))) continue;
    const rows = steps.map((step) => {
      const name = step.textContent.trim().replace(':', '').toLowerCase();
      const item = step.parentElement;
      step.remove();
      const label = make('wa-tag', { size: 's' }, name[0].toUpperCase() + name.slice(1));
      return make('div', { 'data-field': name }, make('dt', {}, label), make('dd', {}, ...item.childNodes));
    });
    list.replaceWith(make('div', { class: 'bf-ac' }, make('dl', {}, ...rows)));
  }
}

function readQuote(paragraph) {
  if (!paragraph.textContent.startsWith('>')) return;
  for (const node of paragraph.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    node.data = node.data.replace(node === paragraph.firstChild ? /(^|\n)> ?/g : /(\n)> ?/g, '$1');
  }
  const first = paragraph.firstChild;
  const alert = /^\s*\[!(\w+)\]\s*/.exec(first.data);
  const kind = alert === null ? undefined : ALERTS[alert[1].toLowerCase()];
  if (kind === undefined) {
    paragraph.replaceWith(make('blockquote', {}, ...paragraph.childNodes));
    return;
  }
  first.data = first.data.slice(alert[0].length);
  const mark = icon(kind[1]);
  mark.slot = 'icon';
  paragraph.replaceWith(make('wa-callout', { class: 'bf-note', variant: kind[0] }, mark, make('p', {}, ...paragraph.childNodes)));
}

function readParagraphs() {
  for (const paragraph of all('p')) {
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(paragraph.textContent.trim())) {
      paragraph.replaceWith(make('wa-divider'));
      continue;
    }
    readTable(paragraph);
    if (paragraph.isConnected) readQuote(paragraph);
  }
}

const EMPHASIS = /(^|[\s(])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?=[\s).,:;!?]|$)/g;

function textNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) found.push(walker.currentNode);
  return found;
}

function readEmphasis() {
  for (const node of textNodes(main)) {
    if (!node.data.includes('*') || node.parentElement.closest('pre, code, script, style, svg') !== null) continue;
    const parts = [];
    let last = 0;
    for (const match of node.data.matchAll(EMPHASIS)) {
      parts.push(node.data.slice(last, match.index) + match[1], make('em', {}, match[2]));
      last = match.index + match[0].length;
    }
    if (parts.length > 0) node.replaceWith(...parts, node.data.slice(last));
  }
}

/** Turns a leading `[x]` or `[ ]` into an icon. The page cannot save a click, so this is not a checkbox. */
function readMarks() {
  for (const holder of all('li, wa-details, wa-step, wa-timeline-item, .bf-grid > wa-card, [data-item]')) {
    const node = textNodes(holder).find((text) => !isBlank(text));
    const match = node === undefined ? null : /^\s*\[([ xX])\]\s*/.exec(node.data);
    if (match === null) continue;
    const done = match[1] !== ' ';
    node.data = node.data.slice(match[0].length);
    holder.dataset.done = String(done);
    if (holder.matches('wa-step')) continue;
    const mark = done ? icon('circle-check', 'Done') : make('wa-icon', { name: 'circle', variant: 'regular', label: 'Not done' });
    mark.classList.add('bf-mark');
    node.before(mark);
  }
}

const PLAIN_LANGUAGES = new Set(['', 'text', 'txt', 'plain', 'gherkin', 'feature', 'mermaid']);

/** The highlighter ships no diff grammar, so each line is colored by its first character. */
function showDiff(code) {
  const lines = code.textContent.replace(/\n$/, '').split('\n');
  const kindOf = (line) => (/^(\+\+\+|---|@@)/.test(line) ? 'head' : line.startsWith('+') ? 'added' : line.startsWith('-') ? 'removed' : undefined);
  const rows = lines.map((line) => make('span', { 'data-line': kindOf(line) }, `${line}\n`));
  const caption = code.closest('.bf-diff')?.querySelector('figcaption');
  const count = (kind) => lines.filter((line) => kindOf(line) === kind).length;
  caption?.append(make('span', { class: 'bf-added' }, ` +${count('added')}`), make('span', { class: 'bf-removed-count' }, ` \u2212${count('removed')}`));
  code.parentElement.replaceWith(make('pre', { class: 'bf-diff-lines' }, make('code', {}, ...rows)));
}

function readCode() {
  for (const code of all('pre > code')) {
    const language = /language-(\S+)/.exec(code.className)?.[1]?.toLowerCase() ?? '';
    if (language === 'diff') {
      showDiff(code);
      continue;
    }
    code.parentElement.replaceWith(make('wa-code-highlighter', { code: code.textContent, language: PLAIN_LANGUAGES.has(language) ? undefined : language }));
  }
}
