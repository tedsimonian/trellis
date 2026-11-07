import assert from 'node:assert/strict';
import { test } from 'node:test';

import { withoutMovedLines } from './moved-lines.js';

const FUNCTION_BODY = [
  'export const collectTopLevelEnums = (schema: Schema) => {',
  '  const found = new Map<string, string[]>();',
  '  for (const entry of schema.entries) found.set(entry.name, entry.values);',
  '  return found;',
  '};',
];

const removal = (path: string, lines: readonly string[]) =>
  [
    `diff --git a/${path} b/${path}`,
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -10,${lines.length} +9,0 @@`,
    ...lines.map((line) => `-${line}`),
    '',
  ].join('\n');

const newFile = (path: string, lines: readonly string[]) =>
  [
    `diff --git a/${path} b/${path}`,
    'new file mode 100644',
    '--- /dev/null',
    `+++ b/${path}`,
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map((line) => `+${line}`),
    '',
  ].join('\n');

const addedLines = (diff: string) =>
  diff
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .map((line) => line.slice(1));

void test('a function moved unchanged into a new file carries no added line', () => {
  const diff = removal('lint.ts', FUNCTION_BODY) + newFile('lint/enum-coverage.ts', FUNCTION_BODY);
  assert.deepEqual(addedLines(withoutMovedLines(diff)), []);
});

void test('a moved function keeps the lines that were edited in the move', () => {
  const edited = FUNCTION_BODY.map((line) =>
    line.includes('found.set')
      ? '  for (const entry of schema.entries) found.set(entry.id, entry.values);'
      : line,
  );
  const diff = removal('lint.ts', FUNCTION_BODY) + newFile('lint/enum-coverage.ts', edited);
  const kept = addedLines(withoutMovedLines(diff));
  assert.ok(kept.includes(edited[2] ?? ''));
  assert.ok(!kept.includes(edited[0] ?? ''));
});

void test('a new function with no removed twin keeps every added line', () => {
  const diff = newFile('lint/enum-coverage.ts', FUNCTION_BODY);
  assert.deepEqual(addedLines(withoutMovedLines(diff)), FUNCTION_BODY);
});

void test('added lines are numbered where they land after a moved run is dropped', () => {
  const lines = ['import { Schema } from "./schema.ts";', ...FUNCTION_BODY];
  const diff = removal('lint.ts', FUNCTION_BODY) + newFile('lint/enum-coverage.ts', lines);
  assert.match(withoutMovedLines(diff), /@@ -0,0 \+1,1 @@\n\+import/);
});

void test('a run too short to mean anything is not treated as moved', () => {
  const diff = removal('a.ts', ['};', '']) + newFile('b.ts', ['};', '']);
  assert.deepEqual(addedLines(withoutMovedLines(diff)), ['};', '']);
});
