import ts from 'typescript';

import { isEmptyJsxContainer, parseSourceFile } from './source-file.js';

const JSX_LINE_BREAK = /\r\n|\r|\n/u;

const isJsdoc = (node: ts.Node): boolean =>
  node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode;

/**
 * Reads JSX text the way the JSX transform does: each line trimmed where it meets a line break,
 * blank lines dropped, and the rest joined by single spaces.
 */
function jsxTextValue(raw: string): string {
  const lines = raw.split(JSX_LINE_BREAK);
  const last = lines.length - 1;
  return lines
    .map((line, at) => {
      const trimmedStart = at === 0 ? line : line.trimStart();
      return at === last ? trimmedStart : trimmedStart.trimEnd();
    })
    .filter((line) => line !== '')
    .join(' ');
}

const isBlankJsxText = (node: ts.Node): boolean =>
  ts.isJsxText(node) && jsxTextValue(node.text) === '';

const isInvisible = (node: ts.Node): boolean =>
  isJsdoc(node) || isEmptyJsxContainer(node) || isBlankJsxText(node);

function syntaxOf(fileName: string, text: string): readonly string[] {
  const source = parseSourceFile(fileName, text);
  const syntax: string[] = [];
  const visit = (node: ts.Node): void => {
    if (isInvisible(node)) return;
    syntax.push(ts.SyntaxKind[node.kind]);
    if (ts.isJsxText(node)) syntax.push(jsxTextValue(node.text));
    else if (ts.isToken(node)) syntax.push(node.getText(source));
    else node.getChildren(source).forEach(visit);
  };
  visit(source);
  return syntax;
}

/**
 * Compares two versions of a file token by token, ignoring comments, layout, empty JSX
 * containers and the JSX whitespace the transform drops.
 */
export function haveSameSyntax(fileName: string, before: string, after: string): boolean {
  const left = syntaxOf(fileName, before);
  const right = syntaxOf(fileName, after);
  return left.length === right.length && left.every((entry, at) => entry === right[at]);
}
