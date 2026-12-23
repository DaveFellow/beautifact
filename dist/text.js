// Small text helpers shared by the parser and the page writer.
import { createHash } from 'node:crypto';
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(text) {
    return text.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}
export function sha256(data) {
    return createHash('sha256').update(data).digest('hex');
}
/** The message of a caught value, for one report line. */
export function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
const ESC = 0x1b;
const BEL = 0x07;
const inRange = (code, low, high) => code >= low && code <= high;
// The end of the escape sequence that starts at `at` (an ESC), or `at + 1` when none follows.
function escapeEnd(line, at) {
    let i = at + 1;
    const kind = line.charAt(i);
    if (kind === '[') {
        i += 1;
        while (i < line.length && inRange(line.charCodeAt(i), 0x30, 0x3f))
            i += 1;
        while (i < line.length && inRange(line.charCodeAt(i), 0x20, 0x2f))
            i += 1;
        return i < line.length && inRange(line.charCodeAt(i), 0x40, 0x7e) ? i + 1 : i;
    }
    if (kind === ']') {
        i += 1;
        while (i < line.length && line.charCodeAt(i) !== BEL && line.charCodeAt(i) !== ESC)
            i += 1;
        if (line.charCodeAt(i) === BEL)
            return i + 1;
        return line.charAt(i + 1) === '\\' ? i + 2 : i;
    }
    return i;
}
/** One report line with its escape sequences, control characters, bidi controls, and line separators removed, so it stays on one clean line. */
export function cleanLine(line) {
    return stripControls(line, false);
}
// Removes escape sequences and control characters; `keepLineFeeds` leaves LF in place for text of several lines.
function stripControls(line, keepLineFeeds) {
    let clean = '';
    let i = 0;
    while (i < line.length) {
        const code = line.charCodeAt(i);
        if (code === ESC)
            i = escapeEnd(line, i);
        else {
            const hidden = code <= 0x1f || inRange(code, 0x7f, 0x9f) || inRange(code, 0x202a, 0x202e) || inRange(code, 0x2066, 0x2069) || code === 0x2028 || code === 0x2029 || code === 0x061c || inRange(code, 0x200b, 0x200f) || code === 0xfeff;
            if (code === 0x09 || (keepLineFeeds && code === 0x0a) || !hidden)
                clean += line.charAt(i);
            i += 1;
        }
    }
    return clean;
}
// Tag characters, variation selectors, fillers, and other hidden marks: they can hide text from a person but not from a model.
const INVISIBLE = /[\u{e0000}-\u{e0fff}]|[\u{fe00}-\u{fe0f}]|\u{ad}|\u{34f}|\u{115f}|\u{1160}|\u{17b4}|\u{17b5}|[\u{180b}-\u{180f}]|[\u{2060}-\u{206f}]|\u{3164}|\u{ffa0}|[\u{fff9}-\u{fffb}]|[\u{1d173}-\u{1d17a}]/gu;
/** Text of several lines, each cleaned as a report line is, with invisible characters removed too. */
export function dataText(text) {
    return text.replace(INVISIBLE, '').split('\n').map(cleanLine).join('\n');
}
/**
 * The Damerau-Levenshtein distance between two words.
 * One adjacent transposition counts as one edit, so `stesp` is one edit from `steps`.
 */
export function damerauDistance(first, second) {
    // Keep the shorter word as the row, so memory is O(min(|a|, |b|)) and only three rows live at once.
    const [a, b] = first.length >= second.length ? [first, second] : [second, first];
    let beforePrevious = [];
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
        const row = [i];
        for (let j = 1; j <= b.length; j += 1) {
            const cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
            let best = Math.min((previous[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost);
            if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) {
                best = Math.min(best, (beforePrevious[j - 2] ?? 0) + 1);
            }
            row.push(best);
        }
        beforePrevious = previous;
        previous = row;
    }
    return previous[b.length] ?? 0;
}
// Replaces each `[label](target)` with its label. It scans with indexOf, so a long line of open brackets stays linear.
function dropLinkTargets(text) {
    let out = '';
    let from = 0;
    let open = text.indexOf('[');
    let close = -1;
    while (open >= 0) {
        if (close < open)
            close = text.indexOf(']', open + 1);
        if (close < 0)
            break;
        if (text.charAt(close + 1) === '(') {
            const end = text.indexOf(')', close + 2);
            if (end < 0)
                break;
            out += text.slice(from, open) + text.slice(open + 1, close);
            from = end + 1;
            open = text.indexOf('[', from);
        }
        else
            open = text.indexOf('[', open + 1);
    }
    return out + text.slice(from);
}
/** Markdown inline text without its markers: code ticks, bold stars, and link targets are dropped. */
export function plainText(markdown) {
    return dropLinkTargets(stripControls(markdown, true))
        .replace(/[`*]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}
