import { parseBlocks, toLines } from './markdown.js';
import { plainText } from './text.js';
import { isGherkinName, splitItem, topLevelItems } from './items.js';
import { chooseVariation } from './theme.js';
export function issueLine(issue) {
    return `${issue.warning ? 'W' : 'E'}-${issue.code} ${issue.label} ${issue.message}`;
}
export function fixLine(fix) {
    return `fixed: ${fix.label} ${fix.from}→${fix.to}`;
}
function titleOf(node) {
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
/** The text a block owns: its heading and body, without its nested blocks. Nested slots stay on an explicit stack. */
export function ownText(nodes) {
    const parts = [];
    const stack = [{ nodes, i: 0 }];
    while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        if (frame.i >= frame.nodes.length) {
            stack.pop();
            continue;
        }
        const node = frame.nodes[frame.i];
        frame.i += 1;
        if (node.kind === 'heading' || node.kind === 'paragraph' || node.kind === 'code' || node.kind === 'html') {
            parts.push(plainText(node.text));
        }
        else if (node.kind === 'list') {
            for (let item = node.items.length - 1; item >= 0; item -= 1)
                stack.push({ nodes: node.items[item], i: 0 });
        }
        else if (node.kind === 'slot') {
            stack.push({ nodes: node.children, i: 0 });
        }
    }
    return parts.join(' ');
}
/** The Gherkin steps a block holds: bold labels on the first top-level list. */
export function gherkinSteps(block) {
    const steps = [];
    for (const item of topLevelItems(block)) {
        const split = splitItem(item);
        if (!split.bold || !isGherkinName(split.name))
            continue;
        const label = `${split.name.slice(0, 1).toUpperCase()}${split.name.slice(1)}`;
        steps.push({ field: split.name, label, text: split.bodySource });
    }
    return steps;
}
function knownType(ctx, type) {
    return ctx.theme.missing || ctx.theme.types.has(type);
}
function warnBadVariables(hint, ctx, label) {
    for (const token of hint.badVariables) {
        ctx.issues.push({ code: 'variable', label, message: `${token} is not a variable`, warning: true });
    }
}
function warnVariables(hint, template, ctx, label) {
    warnBadVariables(hint, ctx, label);
    warnBadSlots(hint, ctx, label);
    for (const name of hint.duplicateVariables) {
        ctx.issues.push({ code: 'duplicate-variable', label, message: `$${name} is set more than once, so the last value is used`, warning: true });
    }
    const used = template?.used ?? new Set();
    const written = template?.written ?? new Set();
    for (const name of Object.keys(hint.variables)) {
        if (!used.has(name))
            ctx.issues.push({ code: 'unused-variable', label, message: `$${name} is not used`, warning: true });
    }
    for (const name of written) {
        if (!Object.hasOwn(hint.variables, name))
            ctx.issues.push({ code: 'missing-variable', label, message: `$${name} is missing, so it is empty`, warning: true });
    }
}
function createBlock(hint, first, ctx, parent) {
    const type = hint.type;
    const title = titleOf(first) || type;
    const label = hint.id ?? `"${title}"`;
    const choice = chooseVariation(ctx.theme, type, hint.variant);
    const block = {
        type,
        hint,
        title,
        children: [],
        cites: hint.cites,
        topLevel: parent === undefined,
        themeView: choice.template === undefined ? { variant: choice.variant } : { variant: choice.variant, template: choice.template },
    };
    if (hint.id !== undefined)
        block.id = hint.id;
    if (choice.fix !== undefined)
        ctx.fixes.push({ label, from: choice.fix.from, to: choice.fix.to });
    if (choice.warning !== undefined)
        ctx.issues.push({ code: 'variation', label, message: choice.warning, warning: true });
    warnVariables(hint, choice.template, ctx, label);
    warnLooseSlot(hint, ctx, parent);
    ctx.blocks.push(block);
    return block;
}
function nest(node, ctx, parent) {
    if (node.kind === 'list')
        node.items = node.items.map((item) => structure(item, ctx, parent));
    return node;
}
function warnClose(ctx, close) {
    ctx.issues.push({ code: 'close', label: close.label, message: 'closes no open hint', warning: true });
}
function dropOpenId(byId, hint) {
    if (hint.id === undefined)
        return;
    const list = byId.get(hint.id);
    if (list === undefined)
        return;
    list.pop();
    if (list.length === 0)
        byId.delete(hint.id);
}
/** Matches closing hints in one container, like nested HTML elements. Lookup by id is constant time. */
function matchContainer(nodes, ctx) {
    const closeAt = new Array(nodes.length);
    const stack = [];
    const byId = new Map();
    const popTo = (stackIndex, at) => {
        while (stack.length - 1 > stackIndex) {
            const inner = stack.pop();
            dropOpenId(byId, inner.hint);
        }
        const target = stack.pop();
        closeAt[target.index] = at;
        dropOpenId(byId, target.hint);
    };
    for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        if (node.kind === 'hint') {
            stack.push({ index: i, hint: node.hint });
            if (node.hint.id !== undefined) {
                const list = byId.get(node.hint.id) ?? [];
                list.push(stack.length - 1);
                byId.set(node.hint.id, list);
            }
        }
        else if (node.kind === 'close') {
            const close = node.close;
            if (close.bad || (close.id !== undefined && (byId.get(close.id)?.at(-1) === undefined))) {
                warnClose(ctx, close);
            }
            else if (close.id !== undefined) {
                popTo(byId.get(close.id)?.at(-1), i);
            }
            else if (stack.length === 0) {
                warnClose(ctx, close);
            }
            else {
                popTo(stack.length - 1, i);
            }
        }
    }
    return closeAt;
}
function skipCloses(nodes, at, limit) {
    let i = at;
    while (i < limit && nodes[i].kind === 'close')
        i += 1;
    return i;
}
function firstContent(nodes, at, limit, hint) {
    return at < limit ? nodes[at] : { kind: 'paragraph', text: '', line: hint.line };
}
function warnBadSlots(hint, ctx, label) {
    for (const token of hint.badSlots) {
        ctx.issues.push({ code: 'slot', label, message: `${token} is not a slot`, warning: true });
    }
}
/** A hint that names a slot and no type. The reader gives no other hint without a type. */
function slotOnly(hint) {
    return hint.type === undefined;
}
function warnLooseSlot(hint, ctx, parent) {
    if (parent !== undefined || hint.slot === undefined)
        return;
    ctx.issues.push({
        code: 'slot',
        label: hint.slot,
        message: `${hint.slot} has no hinted block around it`,
        warning: true,
    });
}
/** Slot names owned by this block, including slots inside lists and slot nodes, but not inside nested typed blocks. */
function slotsUsed(block) {
    const names = new Set();
    const stack = [block.children];
    while (stack.length > 0) {
        const nodes = stack.pop();
        for (const node of nodes) {
            if (node.kind === 'slot') {
                names.add(node.slot);
                stack.push(node.children);
            }
            else if (node.kind === 'block' && node.block.hint.slot !== undefined) {
                names.add(node.block.hint.slot);
            }
            else if (node.kind === 'list') {
                for (const item of node.items)
                    stack.push(item);
            }
        }
    }
    return names;
}
function warnMissingSlots(block, ctx) {
    const written = block.themeView.template?.slots;
    if (written === undefined)
        return;
    const label = block.id ?? `"${block.title}"`;
    for (const name of slotsUsed(block)) {
        if (!written.has(name)) {
            ctx.issues.push({ code: 'slot', label, message: `${name} is not in the template`, warning: true });
        }
    }
}
function slotNode(hint, children) {
    return { kind: 'slot', slot: hint.slot, children, line: hint.line };
}
function startContainer(nodes, ctx, parent) {
    return { nodes, closeAt: matchContainer(nodes, ctx), i: 0, out: [], parent, limit: nodes.length };
}
function startRange(frame, start, limit, parent, out) {
    return { nodes: frame.nodes, closeAt: frame.closeAt, i: start, out, parent, limit };
}
/** A close at the frame limit is the outer close that ended this range, so the hint is still closed. */
function closedEnd(frame, hintAt) {
    const at = frame.closeAt[hintAt];
    if (at === undefined || at > frame.limit)
        return undefined;
    return at;
}
function afterClose(frame, closeAt) {
    return closeAt < frame.limit ? closeAt + 1 : frame.limit;
}
/** Unclosed section end: skip closed ranges so a close can cover a later heading. */
function sectionEnd(frame, headingAt, bodyStart) {
    const heading = frame.nodes[headingAt];
    let end = bodyStart;
    while (end < frame.limit) {
        const node = frame.nodes[end];
        if (node.kind === 'heading' && node.level <= heading.level)
            break;
        if (node.kind === 'hint') {
            const closed = closedEnd(frame, end);
            if (closed !== undefined) {
                end = afterClose(frame, closed);
                continue;
            }
        }
        end += 1;
    }
    let bodyEnd = end;
    while (end < frame.limit && bodyEnd > bodyStart && frame.nodes[bodyEnd - 1].kind === 'hint')
        bodyEnd -= 1;
    return bodyEnd;
}
/** Structures one container. Nested closed ranges use a frame stack, so 1,000 levels stay off the call stack. */
function structure(nodes, ctx, parent) {
    const frames = [startContainer(nodes, ctx, parent)];
    const resumes = [];
    const pushRange = (frame, start, limit, childParent, resume, out) => {
        frames.push(startRange(frame, start, limit, childParent, out));
        resumes.push(resume);
    };
    while (frames.length > 0) {
        const frame = frames[frames.length - 1];
        if (frame.i >= frame.limit) {
            const finished = frame.out;
            frames.pop();
            const resume = resumes.pop();
            if (resume === undefined)
                return finished;
            if (resume.kind === 'block') {
                resume.block.children = resume.heading === undefined ? finished : [resume.heading, ...finished];
                warnMissingSlots(resume.block, ctx);
                resume.out.push({ kind: 'block', block: resume.block, line: resume.block.hint.line });
            }
            else if (resume.kind === 'slot') {
                if (resume.parent !== undefined) {
                    const children = resume.heading === undefined ? finished : [resume.heading, ...finished];
                    resume.out.push(slotNode(resume.hint, children));
                }
            }
            else if (resume.kind === 'list') {
                resume.items.push(finished);
                const nextItem = resume.item + 1;
                if (nextItem < resume.list.items.length) {
                    frames.push(startContainer(resume.list.items[nextItem], ctx, resume.parent));
                    resumes.push({ ...resume, item: nextItem });
                }
                else {
                    resume.list.items = resume.items;
                    resume.out.push(resume.list);
                }
            }
            continue;
        }
        const node = frame.nodes[frame.i];
        if (node.kind === 'close') {
            frame.i += 1;
            continue;
        }
        const nextAt = skipCloses(frame.nodes, frame.i + 1, frame.limit);
        const next = nextAt < frame.limit ? frame.nodes[nextAt] : undefined;
        if (node.kind === 'hint') {
            const { hint } = node;
            const label = hint.id ?? `line ${hint.line + 1}`;
            const closeAt = closedEnd(frame, frame.i);
            if (slotOnly(hint)) {
                const slotLabel = hint.slot ?? label;
                warnBadSlots(hint, ctx, slotLabel);
                warnBadVariables(hint, ctx, slotLabel);
                if (closeAt !== undefined) {
                    const start = frame.i + 1;
                    frame.i = afterClose(frame, closeAt);
                    if (hint.slot === undefined)
                        pushRange(frame, start, closeAt, frame.parent, { kind: 'plain' }, frame.out);
                    else {
                        warnLooseSlot(hint, ctx, frame.parent);
                        const slotOut = frame.parent === undefined ? frame.out : [];
                        pushRange(frame, start, closeAt, frame.parent, { kind: 'slot', hint, parent: frame.parent, out: frame.out }, slotOut);
                    }
                    continue;
                }
                if (hint.slot === undefined || next?.kind === 'heading' || next === undefined || (next.kind === 'hint' && closedEnd(frame, nextAt) === undefined)) {
                    frame.i += 1;
                    continue;
                }
                warnLooseSlot(hint, ctx, frame.parent);
                if (next.kind === 'hint') {
                    const nextClose = closedEnd(frame, nextAt);
                    frame.i = afterClose(frame, nextClose);
                    if (frame.parent === undefined)
                        pushRange(frame, nextAt, nextClose, frame.parent, { kind: 'plain' }, frame.out);
                    else
                        pushRange(frame, nextAt, nextClose, frame.parent, { kind: 'slot', hint, parent: frame.parent, out: frame.out }, []);
                    continue;
                }
                const content = nest(next, ctx, frame.parent);
                if (frame.parent === undefined)
                    frame.out.push(content);
                else
                    frame.out.push(slotNode(hint, [content]));
                frame.i = nextAt + 1;
                continue;
            }
            if (closeAt === undefined && next?.kind === 'heading') {
                frame.i += 1;
                continue;
            }
            if (!knownType(ctx, hint.type)) {
                ctx.issues.push({ code: 'unknown-type', label, message: `${hint.type} is an unknown type`, warning: false });
                frame.i += 1;
                continue;
            }
            if (closeAt !== undefined) {
                const start = frame.i + 1;
                const block = createBlock(hint, firstContent(frame.nodes, start, closeAt, hint), ctx, frame.parent);
                frame.i = afterClose(frame, closeAt);
                pushRange(frame, start, closeAt, block, { kind: 'block', block, out: frame.out }, []);
                continue;
            }
            if (next === undefined || (next.kind === 'hint' && closedEnd(frame, nextAt) === undefined)) {
                ctx.issues.push({ code: 'dangling-hint', label, message: 'hint is followed by nothing', warning: false });
                frame.i += 1;
                continue;
            }
            if (next.kind === 'hint') {
                const nextClose = closedEnd(frame, nextAt);
                const block = createBlock(hint, next, ctx, frame.parent);
                frame.i = afterClose(frame, nextClose);
                pushRange(frame, nextAt, nextClose, block, { kind: 'block', block, out: frame.out }, []);
                continue;
            }
            const block = createBlock(hint, next, ctx, frame.parent);
            block.children = [nest(next, ctx, block)];
            warnMissingSlots(block, ctx);
            frame.out.push({ kind: 'block', block, line: hint.line });
            frame.i = nextAt + 1;
            continue;
        }
        if (node.kind === 'heading') {
            const underNode = next?.kind === 'hint' && next.line === node.line + 1 ? next : undefined;
            const under = underNode?.hint;
            const underAt = underNode === undefined ? -1 : nextAt;
            const underClose = underAt >= 0 ? closedEnd(frame, underAt) : undefined;
            if (under?.type !== undefined && knownType(ctx, under.type)) {
                const heading = node;
                const bodyStart = underAt + 1;
                const bodyEnd = underClose ?? sectionEnd(frame, frame.i, bodyStart);
                const block = createBlock(under, heading, ctx, frame.parent);
                frame.i = underClose !== undefined ? afterClose(frame, underClose) : bodyEnd;
                pushRange(frame, bodyStart, bodyEnd, block, { kind: 'block', block, heading, out: frame.out }, []);
                continue;
            }
            if (under !== undefined && slotOnly(under) && under.slot !== undefined) {
                warnBadSlots(under, ctx, under.slot);
                warnBadVariables(under, ctx, under.slot);
                warnLooseSlot(under, ctx, frame.parent);
                const heading = node;
                const bodyStart = underAt + 1;
                const bodyEnd = underClose ?? sectionEnd(frame, frame.i, bodyStart);
                frame.i = underClose !== undefined ? afterClose(frame, underClose) : bodyEnd;
                if (frame.parent === undefined)
                    frame.out.push(heading);
                const slotOut = frame.parent === undefined ? frame.out : [];
                pushRange(frame, bodyStart, bodyEnd, frame.parent, { kind: 'slot', hint: under, parent: frame.parent, out: frame.out, heading }, slotOut);
                continue;
            }
            ctx.issues.push({ code: 'missing-hint', label: `"${plainText(node.text)}"`, message: 'heading has no bf hint, so it stays untyped', warning: false });
            frame.out.push(node);
            frame.i += 1;
            continue;
        }
        if (node.kind === 'list') {
            if (node.items.length === 0) {
                frame.out.push(node);
                frame.i += 1;
                continue;
            }
            frames.push(startContainer(node.items[0], ctx, frame.parent));
            resumes.push({ kind: 'list', list: node, items: [], item: 0, parent: frame.parent, out: frame.out });
            frame.i += 1;
            continue;
        }
        frame.out.push(node);
        frame.i += 1;
    }
    return [];
}
// Drops each fenced block, the fence lines included. A lazy pattern from every fence line cost quadratic time on a long
// fence line; this scans line by line instead.
function stripFences(source) {
    const kept = [];
    let pending = [];
    let closer;
    for (const line of source.split('\n')) {
        if (closer === undefined) {
            const mark = line.startsWith('```') ? '```' : line.startsWith('~~~') ? '~~~' : undefined;
            if (mark === undefined)
                kept.push(line);
            else {
                closer = mark;
                pending = [line];
            }
        }
        else {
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
function protocolRelativeLinks(text) {
    const found = [];
    const stop = /[)\s]/g;
    let stopAt = -2;
    let open = text.indexOf('[');
    while (open >= 0) {
        const close = text.indexOf(']', open + 1);
        if (close < 0)
            break;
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
function lintProtocolRelative(source, ctx) {
    const unfenced = stripFences(source).replace(/`[^`\n]*`/g, '');
    const targets = [
        ...protocolRelativeLinks(unfenced),
        ...[...unfenced.matchAll(PROTOCOL_RELATIVE_DEFINITION)].map((match) => ({ at: match.index, target: match[1] })),
    ].sort((a, b) => a.at - b.at);
    for (const { target } of targets) {
        ctx.issues.push({ code: 'protocol-relative-link', label: target, message: 'is a protocol-relative target, so it stays text', warning: true });
    }
}
/** Parses a source file against the theme. It never touches the file. */
export function parseDocument(source, theme) {
    const ctx = { blocks: [], issues: [], fixes: [], theme };
    const nodes = structure(parseBlocks(toLines(source)), ctx, undefined);
    lintProtocolRelative(source, ctx);
    return { nodes, blocks: ctx.blocks, issues: ctx.issues, fixes: ctx.fixes };
}
