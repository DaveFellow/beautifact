// Finishes the components: labels, facts, and icons.
'use strict';

// ---------- Finishing the components ----------

/** An item of one line with no bold label has no title, so its text becomes the title. */
function fillLabels() {
  for (const title of all('wa-details > .bf-fold-title')) {
    const details = title.parentElement;
    const rest = [...details.childNodes].filter((node) => node !== title);
    const untitled = isEmpty(title);
    if (!untitled && !rest.every(isBlank)) continue;
    // Nothing is left to unfold, so a card says the same without a dead control.
    details.replaceWith(make('wa-card', { class: 'bf-flat', 'data-done': details.dataset.done }, ...(untitled ? rest : title.childNodes)));
  }
  for (const step of all('wa-step')) {
    const label = step.querySelector('.bf-label');
    const description = step.querySelector('[slot="description"]');
    if (label === null || description === null) continue;
    liftLead(label, description.childNodes);
    if (isEmpty(label)) label.append(...description.childNodes);
    if (isEmpty(description)) description.remove();
    if (isEmpty(label)) step.remove();
  }
  all('.bf-label, .bf-number').filter(isEmpty).forEach((label) => label.remove());
  all('wa-tab').filter(isEmpty).forEach((tab, at) => tab.append(`Option ${at + 1}`));
}

/** A template loop writes a label, then a body in its own element or beside the label. */
function liftLabels() {
  for (const holder of all('[data-item], [data-verdict], .bf-meta dl > div, wa-card, wa-timeline-item, wa-details')) {
    const label = holder.querySelector(holder.matches('[data-item]')
      ? ':scope > .bf-label, :scope > * > .bf-label'
      : ':scope > :is(.bf-label, .bf-number, .bf-fold-title, dt)');
    if (label === null) continue;
    const body = holder.querySelector(':scope > :is(.bf-body, dd), :scope > * > .bf-body');
    const mark = body?.querySelector(':scope > .bf-mark') ?? null;
    const name = liftLead(label, (body ?? holder).childNodes);
    if (name !== null) {
      holder.dataset.key = name;
      if (holder.dataset.verdict !== undefined) holder.dataset.verdict = name;
    }
    // A header must say something, so an item with no label shows its text there.
    if (body !== null && isEmpty(label) && label.getAttribute('slot') === 'label') label.append(...body.childNodes);
    if (mark !== null && !isEmpty(label)) label.prepend(mark);
  }
  for (const tab of all('wa-tab')) {
    const panel = tab.closest('wa-tab-group')?.querySelector(`wa-tab-panel[name="${tab.getAttribute('panel')}"]`);
    if (panel) liftLead(tab, panel.childNodes);
  }
}

const VERDICTS = [['decision', 'check'], ['rejected', 'xmark'], ['why', 'lightbulb']];
const KEY_ICONS = {
  input: 'arrow-right-to-bracket', 'expected output': 'bullseye', do: 'hand-pointer', 'you should see': 'eye',
  before: 'clock-rotate-left', after: 'circle-check', why: 'lightbulb', context: 'circle-info',
  decision: 'check', consequences: 'arrow-turn-down', target: 'bullseye', 'measured by': 'ruler',
  'as a': 'user', 'i want': 'star', 'so that': 'flag',
};

/** Icons for labels a template expects, such as «Input» in a test. Any other label stays plain. */
function showKeyIcons() {
  for (const holder of all('.bf-io [data-key], .bf-change [data-key], .bf-record [data-key], .bf-fields [data-key], .bf-facts [data-key]')) {
    const key = holder.dataset.key.replace(/:$/, '');
    const label = holder.querySelector('.bf-label');
    if (label !== null && !startsWithEmoji(label) && Object.hasOwn(KEY_ICONS, key)) label.prepend(icon(KEY_ICONS[key]), ' ');
  }
}

function readFacts() {
  for (const name of all('.bf-meta dt, .bf-verdict dt, .bf-label')) {
    const last = name.lastChild;
    if (last?.nodeType === Node.TEXT_NODE) last.data = last.data.replace(/:\s*$/, '');
  }
  for (const row of all('.bf-meta dl > div, .bf-record > [data-item], .bf-bar > wa-tag')) {
    const name = row.querySelector('dt, .bf-label');
    const value = row.querySelector('dd, .bf-body');
    if (name === null || value === null || name.textContent.replace(/^[^\p{L}]+/u, '').trim().toLowerCase() !== 'status') continue;
    const text = value.textContent.trim();
    row.closest('.bf-banner')?.querySelector('wa-callout').setAttribute('variant', toneOf(text));
    if (row.matches('wa-tag')) row.setAttribute('variant', toneOf(text));
    else if (value.children.length === 0) value.replaceChildren(make('wa-badge', { appearance: 'filled', variant: toneOf(text) }, text));
  }
  for (const row of all('[data-verdict]')) {
    const kind = VERDICTS.find(([name]) => row.dataset.verdict.startsWith(name));
    const name = row.querySelector('dt');
    if (kind !== undefined && !startsWithEmoji(name)) name.prepend(icon(kind[1]), ' ');
  }
}
