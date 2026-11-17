import ts from 'typescript';

const SCRIPT_KINDS: Readonly<Record<string, ts.ScriptKind>> = {
  '.ts': ts.ScriptKind.TS,
  '.mts': ts.ScriptKind.TS,
  '.cts': ts.ScriptKind.TS,
  '.tsx': ts.ScriptKind.TSX,
  '.jsx': ts.ScriptKind.JSX,
};

const EXTENSION = /\.[^./]+$/u;

/**
 * Parses a file as the script kind its extension names, reading any extension not in the
 * TypeScript or JSX families as JavaScript.
 */
export function parseSourceFile(fileName: string, text: string): ts.SourceFile {
  const extension = EXTENSION.exec(fileName)?.[0] ?? '';
  const scriptKind = SCRIPT_KINDS[extension] ?? ts.ScriptKind.JS;
  return ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, scriptKind);
}

export const isEmptyJsxContainer = (node: ts.Node): node is ts.JsxExpression =>
  ts.isJsxExpression(node) && node.expression === undefined;
