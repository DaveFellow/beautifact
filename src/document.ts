// Matches hints to the blocks they type, nests the blocks, and lints what a source file says on its own.
import type { Hint } from './hint.js';
import { parseBlocks, toLines } from './markdown.js';
import type { Block, HeadingNode, Node, SlotNode } from './model.js';
import { editDistance, plainText } from './text.js';
import { isGherkinName, splitItem, topLevelItems } from './items.js';
import { chooseVariation, type ActiveTheme } from './theme.js';
import type { Config, TypeConfig } from './types.js';

export interface Issue {
  /** For example `missing-hint`. */
  code: string;
  /** The block's id, or its quoted title when it has none. */
  label: string;
  message: string;
  /** A warning never fails a strict build. */
  warning: boolean;
}

export interface Fix {
  label: string;
  from: string;
  to: string;
}

export interface Doc {
  nodes: Node[];
  /** Every block, in source order. */
  blocks: Block[];
  issues: Issue[];
  fixes: Fix[];
}

export interface GherkinStep {
  field: string;
  label: string;
  text: string;
}

interface Context {
  config: Config;
  types: Map<string, TypeConfig>;
  blocks: Block[];
  issues: Issue[];
  fixes: Fix[];
  trail: { level: number; text: string }[];
  /** Set when this build renders through a theme. Absent keeps the legacy path. */
  theme?: ActiveTheme;
}

const GHERKIN = /^\*\*(given|when|then|and|but)\*\*[ \t]*(.*)$/is;

export function issueLine(issue: Issue): string {
  return `${issue.warning ? 'W' : 'E'}-${issue.code} ${issue.label} ${issue.message}`;
}

export function fixLine(fix: Fix): string {
  return `fixed: ${fix.label} ${fix.from}→${fix.to}`;
}

function titleOf(node: Node | undefined): string {
  switch (node?.kind) {
    case 'heading':
    case 'paragraph':
      return plainText(node.text).slice(0, 80);
    case 'list':
      return titleOf(node.items[0]?.[0]);
    default:
      return '';
  }
}

/** The text a block owns: its heading and body, without its nested blocks. */
export function ownText(nodes: Node[]): string {
  const parts: string[] = [];
  const walk = (list: Node[]): void => {
    for (const node of list) {
      if (node.kind === 'heading' || node.kind === 'paragraph' || node.kind === 'code' || node.kind === 'html') {
        parts.push(plainText(node.text));
      } else if (node.kind === 'list') node.items.forEach(walk);
      else if (node.kind === 'slot') walk(node.children);
    }
  };
  walk(nodes);
  return parts.join(' ');
}

/** The Gherkin step a list item starts with, when its field is one the type allows. */
export function gherkinStep(item: Node[], allowed: string[]): GherkinStep | undefined {
  const first = item[0] as { text?: string } | undefined;
  if (first === undefined) return undefined;
  const match = GHERKIN.exec(first.text ?? '');
  const field = match?.[1]?.toLowerCase() as string;
  if (!match || !allowed.includes(field)) return undefined;
  return { field, label: `${field.slice(0, 1).toUpperCase()}${field.slice(1)}`, text: (match[2] as string).trim() };
}

/** The Gherkin steps a themed `ac` block holds: bold labels on the first top-level list. */
function themedGherkinSteps(block: Block): GherkinStep[] {
  const steps: GherkinStep[] = [];
  for (const item of topLevelItems(block)) {
    const split = splitItem(item);
    if (!split.bold || !isGherkinName(split.name)) continue;
    const label = `${split.name.slice(0, 1).toUpperCase()}${split.name.slice(1)}`;
    steps.push({ field: split.name, label, text: split.bodySource });
  }
  return steps;
}

/** The Gherkin steps a block's lists hold, in source order. */
export function gherkinSteps(block: Block): GherkinStep[] {
  if (block.themeView !== undefined) return themedGherkinSteps(block);
  const allowed = block.config.fields as string[];
  const steps: GherkinStep[] = [];
  for (const node of block.children) {
    if (node.kind !== 'list') continue;
    for (const item of node.items) {
      const step = gherkinStep(item, allowed);
      if (step) steps.push(step);
    }
  }
  return steps;
}

const PRIORITIES = ['must', 'should', 'could', 'wont'];

/** A block carries at most one priority: the highest one wins, silently. */
function withHighestPriority(mods: string[]): string[] {
  const top = PRIORITIES.find((priority) => mods.includes(priority));
  return mods.filter((mod) => !PRIORITIES.includes(mod) || mod === top);
}

function resolveMods(mods: string[], allowed: string[], label: string, ctx: Context): string[] {
  const kept: string[] = [];
  for (const mod of mods) {
    const lower = mod.toLowerCase();
    if (allowed.includes(lower)) {
      kept.push(lower);
      continue;
    }
    const limit = Math.max(1, Math.floor(mod.length / 3));
    const scored = allowed.map((name) => ({ name, distance: editDistance(lower, name) })).filter((entry) => entry.distance <= limit);
    const best = Math.min(...scored.map((entry) => entry.distance));
    const near = scored.filter((entry) => entry.distance === best).map((entry) => entry.name);
    const [only] = near;
    if (near.length === 1 && only !== undefined) {
      ctx.fixes.push({ label, from: mod, to: only });
      kept.push(only);
    } else if (near.length > 1) {
      ctx.issues.push({ code: 'ambiguous-modifier', label, message: `${mod} (candidates: ${near.join(', ')})`, warning: false });
    } else {
      ctx.issues.push({ code: 'unknown-modifier', label, message: `${mod} is not allowed here`, warning: false });
    }
  }
  return withHighestPriority([...new Set(kept)]);
}

function resolveEvents(block: Block, hint: Hint, label: string, ctx: Context): void {
  const variant = hint.variant === undefined ? undefined : block.config.variants !== undefined && Object.hasOwn(block.config.variants, hint.variant) ? block.config.variants[hint.variant] : undefined;
  for (const ref of hint.events) {
    const candidates = (variant?.events ?? []).filter((event) => event.name === ref.name && (ref.on === undefined || event.on === ref.on));
    const [found] = candidates;
    const bareAmongSeveral = ref.on === undefined && hint.events.length > 1;
    if (bareAmongSeveral || candidates.length > 1) {
      ctx.issues.push({ code: 'ambiguous-event', label, message: `${ref.name} is ambiguous`, warning: false });
    } else if (found) {
      block.on.push(found.on);
      block.call.push(found.call);
      const [childName = '', fn = ''] = found.call.split('.');
      const child = variant?.children !== undefined && Object.hasOwn(variant.children, childName) ? variant.children[childName] : undefined;
      if (child) block.parts.push({ part: childName, tag: child.tag, functions: [fn] });
    } else {
      const known = (variant?.events ?? []).map((event) => event.name).join(', ');
      ctx.issues.push({ code: 'unknown-event', label, message: `${ref.name} (candidates: ${known})`, warning: false });
    }
  }
}

function knownType(ctx: Context, type: string): boolean {
  if (ctx.theme !== undefined) return ctx.theme.missing || ctx.theme.types.has(type);
  return ctx.types.has(type);
}

function warnBadVariables(hint: Hint, ctx: Context, label: string): void {
  for (const token of hint.badVariables) {
    ctx.issues.push({ code: 'variable', label, message: `${token} is not a variable`, warning: true });
  }
}

function warnVariables(hint: Hint, template: { used: ReadonlySet<string>; written: ReadonlySet<string> } | undefined, ctx: Context, label: string): void {
  warnBadVariables(hint, ctx, label);
  warnBadSlots(hint, ctx, label);
  for (const name of hint.duplicateVariables) {
    ctx.issues.push({ code: 'duplicate-variable', label, message: `$${name} is set more than once, so the last value is used`, warning: true });
  }
  const used = template?.used ?? new Set<string>();
  const written = template?.written ?? new Set<string>();
  for (const name of Object.keys(hint.variables)) {
    if (!used.has(name)) ctx.issues.push({ code: 'unused-variable', label, message: `$${name} is not used`, warning: true });
  }
  for (const name of written) {
    if (!Object.hasOwn(hint.variables, name)) ctx.issues.push({ code: 'missing-variable', label, message: `$${name} is missing, so it is empty`, warning: true });
  }
}

function createThemeBlock(hint: Hint, config: TypeConfig, first: Node, ctx: Context, parent: Block | undefined, removed: boolean): Block {
  const type = hint.type as string;
  const theme = ctx.theme as ActiveTheme;
  const title = titleOf(first) || type;
  const label = hint.id ?? `"${title}"`;
  const choice = chooseVariation(theme, type, hint.variant);
  const block: Block = {
    type,
    config,
    hint,
    classes: [],
    title,
    children: [],
    cites: hint.cites,
    on: [],
    call: [],
    parts: [],
    topLevel: parent === undefined,
    removed,
    variant: choice.variant,
    themeView: choice.template === undefined ? { variant: choice.variant } : { variant: choice.variant, template: choice.template },
  };
  if (hint.id !== undefined) block.id = hint.id;
  if (choice.fix !== undefined) ctx.fixes.push({ label, from: choice.fix.from, to: choice.fix.to });
  if (choice.warning !== undefined) ctx.issues.push({ code: 'variation', label, message: choice.warning, warning: true });
  warnVariables(hint, choice.template, ctx, label);
  warnLooseSlot(hint, ctx, parent);
  return block;
}

function createBlock(hint: Hint, config: TypeConfig, first: Node, ctx: Context, parent: Block | undefined, removed: boolean): Block {
  if (ctx.theme !== undefined) {
    const block = createThemeBlock(hint, config, first, ctx, parent, removed);
    ctx.blocks.push(block);
    return block;
  }
  const type = hint.type as string;
  const title = titleOf(first) || type;
  const label = hint.id ?? `"${title}"`;
  const mods = resolveMods(hint.mods, config.mods ?? [], label, ctx);
  const block: Block = {
    type,
    config,
    hint,
    classes: [...(config.class ?? []), ...mods],
    title,
    children: [],
    cites: hint.cites,
    on: [],
    call: [],
    parts: [],
    topLevel: parent === undefined,
    removed,
  };
  if (hint.id !== undefined) block.id = hint.id;
  if (hint.variant !== undefined) {
    if (config.variants !== undefined && Object.hasOwn(config.variants, hint.variant)) block.variant = hint.variant;
    else ctx.issues.push({ code: 'unknown-variant', label, message: `${hint.variant} is not a variant of ${type}`, warning: false });
  }
  resolveEvents(block, hint, label, ctx);
  ctx.blocks.push(block);
  return block;
}

/** True when a heading above the current position starts with «REMOVED». */
function inRemoved(ctx: Context): boolean {
  return ctx.trail.some((entry) => /^removed\b/i.test(entry.text));
}

/** Tracks the headings above the current position. Returns whether one of them is a «REMOVED» heading. */
function enterHeading(heading: HeadingNode, ctx: Context): boolean {
  while (ctx.trail.length > 0 && (ctx.trail.at(-1) as { level: number }).level >= heading.level) ctx.trail.pop();
  const removed = inRemoved(ctx);
  ctx.trail.push({ level: heading.level, text: heading.text });
  return removed;
}

function nest(node: Node, ctx: Context, parent: Block | undefined): Node {
  if (node.kind === 'list') node.items = node.items.map((item) => structure(item, ctx, parent));
  return node;
}

function warnBadSlots(hint: Hint, ctx: Context, label: string): void {
  for (const token of hint.badSlots) {
    ctx.issues.push({ code: 'slot', label, message: `${token} is not a slot`, warning: true });
  }
}

/** A hint that names a slot and no type. */
function slotOnly(hint: Hint): boolean {
  return hint.type === undefined && hint.mods.length === 0 && (hint.slot !== undefined || hint.badSlots.length > 0);
}

function warnLooseSlot(hint: Hint, ctx: Context, parent: Block | undefined): void {
  if (parent !== undefined || hint.slot === undefined) return;
  ctx.issues.push({
    code: 'slot',
    label: hint.slot,
    message: `${hint.slot} has no hinted block around it`,
    warning: true,
  });
}

/** Slot names owned by this block, including slots inside lists and slot nodes, but not inside nested typed blocks. */
function slotsUsed(block: Block): Set<string> {
  const names = new Set<string>();
  const walk = (nodes: Node[]): void => {
    for (const node of nodes) {
      if (node.kind === 'slot') {
        names.add(node.slot);
        walk(node.children);
      } else if (node.kind === 'block' && node.block.hint.slot !== undefined) {
        names.add(node.block.hint.slot);
      } else if (node.kind === 'list') {
        for (const item of node.items) walk(item);
      }
    }
  };
  walk(block.children);
  return names;
}

function warnMissingSlots(block: Block, ctx: Context): void {
  const written = block.themeView?.template?.slots;
  if (written === undefined) return;
  const label = block.id ?? `"${block.title}"`;
  for (const name of slotsUsed(block)) {
    if (!written.has(name)) {
      ctx.issues.push({ code: 'slot', label, message: `${name} is not in the template`, warning: true });
    }
  }
}

function slotNode(hint: Hint, children: Node[]): SlotNode {
  return { kind: 'slot', slot: hint.slot as string, children, line: hint.line, classes: [] };
}

/** The heading and the exclusive end of its section body, with trailing hint lines left for the next heading. */
function sectionBounds(nodes: Node[], headingAt: number, bodyStart: number): { heading: HeadingNode; bodyEnd: number } {
  const heading = nodes[headingAt] as HeadingNode;
  let end = bodyStart;
  while (end < nodes.length && !((nodes[end] as Node).kind === 'heading' && ((nodes[end] as HeadingNode).level <= heading.level))) end += 1;
  let bodyEnd = end;
  while (end < nodes.length && bodyEnd > bodyStart && (nodes[bodyEnd - 1] as Node).kind === 'hint') bodyEnd -= 1;
  return { heading, bodyEnd };
}

function section(
  nodes: Node[],
  at: number,
  bodyStart: number,
  hint: Hint,
  config: TypeConfig,
  ctx: Context,
  parent: Block | undefined,
): [Node, number] {
  const { heading, bodyEnd } = sectionBounds(nodes, at, bodyStart);
  const removed = enterHeading(heading, ctx);
  const block = createBlock(hint, config, heading, ctx, parent, removed);
  block.children = [heading, ...structure(nodes.slice(bodyStart, bodyEnd), ctx, block)];
  warnMissingSlots(block, ctx);
  return [{ kind: 'block', block, line: hint.line, classes: [] }, bodyEnd];
}

function slotSection(
  nodes: Node[],
  headingAt: number,
  bodyStart: number,
  hint: Hint,
  ctx: Context,
  parent: Block | undefined,
): [Node[], number] {
  const { heading, bodyEnd } = sectionBounds(nodes, headingAt, bodyStart);
  enterHeading(heading, ctx);
  const children = [heading, ...structure(nodes.slice(bodyStart, bodyEnd), ctx, parent)];
  if (parent === undefined) return [children, bodyEnd];
  return [[slotNode(hint, children)], bodyEnd];
}

function structure(nodes: Node[], ctx: Context, parent: Block | undefined): Node[] {
  const out: Node[] = [];
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i] as Node;
    const next = nodes[i + 1];
    if (node.kind === 'hint') {
      const { hint } = node;
      const label = hint.id ?? `line ${hint.line + 1}`;
      const config = ctx.types.get(hint.type as string);
      if (ctx.theme !== undefined && slotOnly(hint)) {
        const slotLabel = hint.slot ?? label;
        warnBadSlots(hint, ctx, slotLabel);
        warnBadVariables(hint, ctx, slotLabel);
        if (hint.slot === undefined || next?.kind === 'heading' || next === undefined || next.kind === 'hint') {
          i += 1;
        } else {
          warnLooseSlot(hint, ctx, parent);
          const content = nest(next, ctx, parent);
          if (parent === undefined) out.push(content);
          else out.push(slotNode(hint, [content]));
          i += 2;
        }
      } else if (hint.type === undefined) {
        const modLabel = `.${hint.mods.join('.')}`;
        if (!parent) {
          ctx.issues.push({ code: 'outside-block', label: modLabel, message: 'modifier-only hint is outside a typed block, so nothing is applied', warning: true });
        } else if (next && next.kind !== 'hint') {
          for (const mod of resolveMods(hint.mods, parent.config.mods ?? [], modLabel, ctx)) next.classes.push(mod);
        }
        i += 1;
      } else if (next?.kind === 'heading') {
        // A hint above a heading types nothing. The heading is reported when it has no hint under it.
        i += 1;
      } else if (!knownType(ctx, hint.type)) {
        const message = ctx.theme === undefined ? `${hint.type} is not a type in the config` : `${hint.type} is an unknown type`;
        ctx.issues.push({ code: 'unknown-type', label, message, warning: false });
        i += 1;
      } else if (next === undefined || next.kind === 'hint') {
        ctx.issues.push({ code: 'dangling-hint', label, message: 'hint is followed by nothing', warning: false });
        i += 1;
      } else {
        const block = createBlock(hint, config ?? { tag: 'div' }, next, ctx, parent, inRemoved(ctx));
        block.children = [nest(next, ctx, block)];
        warnMissingSlots(block, ctx);
        out.push({ kind: 'block', block, line: hint.line, classes: [] });
        i += 2;
      }
    } else if (node.kind === 'heading') {
      const under = next?.kind === 'hint' && next.line === node.line + 1 ? next.hint : undefined;
      const config = ctx.types.get(under?.type as string);
      if (under?.type !== undefined && knownType(ctx, under.type)) {
        const [block, end] = section(nodes, i, i + 2, under, config ?? { tag: 'div' }, ctx, parent);
        out.push(block);
        i = end;
      } else if (ctx.theme !== undefined && under !== undefined && slotOnly(under) && under.slot !== undefined) {
        warnBadSlots(under, ctx, under.slot);
        warnBadVariables(under, ctx, under.slot);
        warnLooseSlot(under, ctx, parent);
        const [placed, end] = slotSection(nodes, i, i + 2, under, ctx, parent);
        for (const child of placed) out.push(child);
        i = end;
      } else {
        enterHeading(node, ctx);
        ctx.issues.push({ code: 'missing-hint', label: `"${plainText(node.text)}"`, message: 'heading has no bf hint, so it stays untyped', warning: false });
        out.push(node);
        i += 1;
      }
    } else {
      out.push(nest(node, ctx, parent));
      i += 1;
    }
  }
  return out;
}

// Drops each fenced block, the fence lines included. A lazy pattern from every fence line cost quadratic time on a long
// fence line; this scans line by line instead.
function stripFences(source: string): string {
  const kept: string[] = [];
  let pending: string[] = [];
  let closer: string | undefined;
  for (const line of source.split('\n')) {
    if (closer === undefined) {
      const mark = line.startsWith('```') ? '```' : line.startsWith('~~~') ? '~~~' : undefined;
      if (mark === undefined) kept.push(line);
      else {
        closer = mark;
        pending = [line];
      }
    } else {
      pending.push(line);
      if (line.startsWith(closer)) {
        kept.push('');
        closer = undefined;
      }
    }
  }
  // A fence that never closes stays in the text.
  return [...kept, ...(closer === undefined ? [] : pending)].join('\n');
}

const PROTOCOL_RELATIVE_DEFINITION = /^ {0,3}\[[^\]\n]+\]:\s*(\/\/\S*)/gm;

// The `//` targets of inline links and images, found by scanning so a long line of open brackets stays linear.
function protocolRelativeLinks(text: string): { at: number; target: string }[] {
  const found: { at: number; target: string }[] = [];
  const stop = /[)\s]/g;
  let stopAt = -2;
  let open = text.indexOf('[');
  while (open >= 0) {
    const close = text.indexOf(']', open + 1);
    if (close < 0) break;
    let next = text.indexOf('[', close + 1);
    if (text.startsWith('(//', close + 1)) {
      // The first `)` or whitespace at or after the target start, remembered so a long run of open links is read once.
      if (stopAt !== -1 && stopAt < close + 4) {
        stop.lastIndex = close + 4;
        stopAt = stop.exec(text)?.index ?? -1;
      }
      const end = stopAt < 0 ? text.length : stopAt;
      if (text.charAt(end) === ')') {
        found.push({ at: close + 2, target: text.slice(close + 2, end) });
        next = text.indexOf('[', end + 1);
      }
    }
    open = next;
  }
  return found;
}

// A link or image whose target starts with `//` stays text, so each one is reported.
function lintProtocolRelative(source: string, ctx: Context): void {
  const unfenced = stripFences(source).replace(/`[^`\n]*`/g, '');
  const targets = [
    ...protocolRelativeLinks(unfenced),
    ...[...unfenced.matchAll(PROTOCOL_RELATIVE_DEFINITION)].map((match) => ({ at: match.index, target: match[1] as string })),
  ].sort((a, b) => a.at - b.at);
  for (const { target } of targets) {
    ctx.issues.push({ code: 'protocol-relative-link', label: target, message: 'is a protocol-relative target, so it stays text', warning: true });
  }
}

/** Parses a source file against the config. It never touches the file. `theme` switches the build onto the theme engine. */
export function parseDocument(source: string, config: Config, theme?: ActiveTheme): Doc {
  const ctx: Context = { config, types: new Map(Object.entries(config.types)), blocks: [], issues: [], fixes: [], trail: [] };
  if (theme !== undefined) ctx.theme = theme;
  const nodes = structure(parseBlocks(toLines(source), 0, theme !== undefined), ctx, undefined);
  lintProtocolRelative(source, ctx);
  return { nodes, blocks: ctx.blocks, issues: ctx.issues, fixes: ctx.fixes };
}
