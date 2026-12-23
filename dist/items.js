import { plainText } from './text.js';
const GHERKIN_STEP = /^(given|when|then|and|but)$/;
/** Leading `**label**` on one line, matching the inline Markdown reader. */
function leadingBold(text) {
    if (!text.startsWith('**'))
        return undefined;
    const end = text.indexOf('**', 2);
    if (end < 3)
        return undefined;
    const inner = text.slice(2, end);
    if (inner.includes('\n'))
        return undefined;
    return { inner, rest: text.slice(end + 2).replace(/^\s+/, '') };
}
function nodeSource(node) {
    if (node.kind === 'heading' || node.kind === 'paragraph' || node.kind === 'code' || node.kind === 'html')
        return node.text;
    if (node.kind === 'list')
        return node.items.map((item) => item.map(nodeSource).join('\n')).join('\n');
    return '';
}
function bodySourceOf(lead, rest) {
    const parts = [lead ?? '', ...rest.map(nodeSource)].filter((part) => part !== '');
    return parts.join('\n').trim();
}
function named(labelMd) {
    return plainText(labelMd).toLowerCase();
}
/** Splits one list item into its label and body, following the theme item rules. */
export function splitItem(item) {
    const first = item[0];
    if (first?.kind !== 'paragraph') {
        return {
            labelMd: '',
            name: '',
            bold: false,
            item,
            bodyLead: undefined,
            bodyRest: item,
            bodySource: item.map(nodeSource).join('\n').trim(),
        };
    }
    const bold = leadingBold(first.text);
    if (bold !== undefined) {
        const bodyRest = item.slice(1);
        return {
            labelMd: bold.inner,
            name: named(bold.inner),
            bold: true,
            item,
            bodyLead: bold.rest,
            bodyRest,
            bodySource: bodySourceOf(bold.rest, bodyRest),
        };
    }
    const breakAt = first.text.indexOf('\n');
    if (breakAt >= 0 || item.length > 1) {
        const labelMd = breakAt >= 0 ? first.text.slice(0, breakAt) : first.text;
        const bodyLead = breakAt >= 0 ? first.text.slice(breakAt + 1) : undefined;
        const bodyRest = item.slice(1);
        return {
            labelMd,
            name: named(labelMd),
            bold: false,
            item,
            bodyLead,
            bodyRest,
            bodySource: bodySourceOf(bodyLead, bodyRest),
        };
    }
    return {
        labelMd: '',
        name: '',
        bold: false,
        item,
        bodyLead: first.text,
        bodyRest: [],
        bodySource: first.text.trim(),
    };
}
/** The items of the first list in `nodes`. */
export function itemsOf(nodes) {
    for (const node of nodes) {
        if (node.kind === 'list')
            return node.items;
    }
    return [];
}
/** The items of the first list at the top level of the block's content, after its heading. */
export function topLevelItems(block) {
    const start = block.children[0]?.kind === 'heading' ? 1 : 0;
    return itemsOf(block.children.slice(start));
}
/** True when `name` is a Gherkin step label. */
export function isGherkinName(name) {
    return GHERKIN_STEP.test(name);
}
