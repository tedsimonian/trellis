import ts from 'typescript';

import { isEmptyJsxContainer, parseSourceFile } from './source-file.js';

interface Span {
  readonly start: number;
  readonly end: number;
}

interface Edit extends Span {
  readonly replacement: string;
}

interface Line extends Span {
  readonly next: number;
}

export interface ReportedLocation {
  readonly line: number;
  readonly column: number;
  readonly endLine?: number | undefined;
  readonly endColumn?: number | undefined;
}

const LINE_BREAK = /\r\n|[\r\n\u2028\u2029]/gu;

const BYTE_ORDER_MARK = '\uFEFF';

const COMMENT_OPENING = /^\/[/*]/u;

const LINE_FEED = '\n';

function lineStartsOf(text: string): readonly number[] {
  return [0, ...[...text.matchAll(LINE_BREAK)].map((match) => match.index + match[0].length)];
}

function offsetOf(lineStarts: readonly number[], line: number, column: number): number {
  const lineStart = lineStarts[line - 1];
  if (lineStart === undefined) throw new Error(`Line ${String(line)} is past the end of the file.`);
  return lineStart + column - 1;
}

/**
 * Turns ESLint's one-based locations into spans of the file's text, which ESLint reads without
 * its byte order mark.
 */
function commentSpans(text: string, reports: readonly ReportedLocation[]): readonly Span[] {
  const shift = text.startsWith(BYTE_ORDER_MARK) ? BYTE_ORDER_MARK.length : 0;
  const lineStarts = lineStartsOf(text.slice(shift));
  return reports.map((report) => {
    const span = {
      start: shift + offsetOf(lineStarts, report.line, report.column),
      end: shift + offsetOf(lineStarts, report.endLine ?? report.line, report.endColumn ?? 0),
    };
    if (!COMMENT_OPENING.test(text.slice(span.start, span.end))) {
      throw new Error(`Line ${String(report.line)} reports something that is not a comment.`);
    }
    return span;
  });
}

function emptyJsxContainers(fileName: string, text: string): readonly Span[] {
  const source = parseSourceFile(fileName, text);
  const containers: Span[] = [];
  const visit = (node: ts.Node): void => {
    if (isEmptyJsxContainer(node)) containers.push({ start: node.getStart(source), end: node.end });
    ts.forEachChild(node, visit);
  };
  visit(source);
  return containers;
}

const encloses = (outer: Span, inner: Span): boolean =>
  outer.start <= inner.start && inner.end <= outer.end;

function textOutside(text: string, within: Span, removed: readonly Span[]): string {
  let kept = '';
  let from = within.start;
  for (const span of removed) {
    kept += text.slice(from, span.start);
    from = span.end;
  }
  return kept + text.slice(from, within.end);
}

function emptiedContainers(
  text: string,
  comments: readonly Span[],
  containers: readonly Span[],
): readonly Span[] {
  return containers.filter((container) => {
    const interior = { start: container.start + 1, end: container.end - 1 };
    const inside = comments.filter((comment) => encloses(interior, comment));
    return inside.length > 0 && textOutside(text, interior, inside).trim() === '';
  });
}

function deletedSpans(fileName: string, text: string, comments: readonly Span[]): Span[] {
  const containers = emptiedContainers(text, comments, emptyJsxContainers(fileName, text));
  const loose = comments.filter(
    (comment) => !containers.some((container) => encloses(container, comment)),
  );
  return [...loose, ...containers].sort((left, right) => left.start - right.start);
}

const isBlank = (text: string): boolean => text.trim() === '';

const isHorizontalSpace = (text: string): boolean => !text.includes(LINE_FEED) && isBlank(text);

function joinNeighbours(text: string, spans: readonly Span[]): readonly Span[] {
  const joined: Span[] = [];
  for (const span of spans) {
    const previous = joined.at(-1);
    if (previous !== undefined && isHorizontalSpace(text.slice(previous.end, span.start))) {
      joined[joined.length - 1] = { start: previous.start, end: Math.max(previous.end, span.end) };
    } else {
      joined.push(span);
    }
  }
  return joined;
}

function lineAround(text: string, span: Span): Line {
  const start = text.lastIndexOf(LINE_FEED, span.start - 1) + 1;
  const lineFeed = text.indexOf(LINE_FEED, span.end);
  if (lineFeed === -1) return { start, end: text.length, next: text.length };
  return { start, end: lineFeed, next: lineFeed + 1 };
}

const spaceAtEnd = (text: string): number => text.length - text.trimEnd().length;

const spaceAtStart = (text: string): number => text.length - text.trimStart().length;

/**
 * Removes a comment that shares its line with code, along with the spaces beside it, leaving one
 * space where code sits on both sides so two tokens never join.
 */
function inlineEdit(span: Span, before: string, after: string): Edit {
  const codeOnBothSides = !isBlank(before) && !isBlank(after);
  return {
    start: span.start - spaceAtEnd(before),
    end: span.end + spaceAtStart(after),
    replacement: codeOnBothSides ? ' ' : '',
  };
}

function editFor(text: string, span: Span): Edit {
  const line = lineAround(text, span);
  const before = text.slice(line.start, span.start);
  const after = text.slice(span.end, line.end);
  if (isBlank(before) && isBlank(after))
    return { start: line.start, end: line.next, replacement: '' };
  return inlineEdit(span, before, after);
}

/**
 * Deletes the comments ESLint reported, taking a comment's own lines when it is alone on them
 * and the braces of a JSX container it leaves empty.
 *
 * @param reports - Each comment's location as an ESLint message gives it.
 * @returns The text before formatting, so blank lines may still need collapsing.
 */
export function stripReportedComments(
  fileName: string,
  text: string,
  reports: readonly ReportedLocation[],
): string {
  const comments = commentSpans(text, reports);
  return joinNeighbours(text, deletedSpans(fileName, text, comments))
    .map((span) => editFor(text, span))
    .reduceRight(
      (stripped, edit) =>
        stripped.slice(0, edit.start) + edit.replacement + stripped.slice(edit.end),
      text,
    );
}
