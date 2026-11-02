import type { GeneratedArtefact } from '@trellis/artefacts';

const INDEX_PATH = 'decisions/README.md';

const HEADER = `<!-- GENERATED FILE. DO NOT EDIT. -->
<!-- Source of truth: the decision records in this directory. -->
<!-- Regenerate with: pnpm generate -->

# Decision records

Each record says what was chosen and what it rules out, as it was true when it was
written. A record is never edited when a later one changes it. The last column is built
from the sentence a changing record opens with: "amends", "reverses" or "changes", then
the number it changes.
`;

const FILE_NAME = /^(\d{4})-.+\.md$/;

const TITLE = /^#\s+\d{4}\s+—\s+(.+)$/;

const CHANGING = /\b(?:amends|reverses|changes)\b/i;

const REFERENCE = /decisions\/(\d{4})/g;

export interface DecisionFile {
  readonly name: string;
  readonly text: string;
}

export interface DecisionRecord {
  readonly number: string;
  readonly name: string;
  readonly title: string;
  readonly changes: readonly string[];
}

export function isRecordFile(name: string): boolean {
  return FILE_NAME.test(name);
}

function opening(text: string): string {
  const lines = text.split('\n').slice(1);
  const end = lines.findIndex((line) => line.startsWith('## '));
  return (end === -1 ? lines : lines.slice(0, end)).join(' ');
}

function numbersChanged(text: string): readonly string[] {
  const sentences = opening(text).split(/(?<=\.)\s+/);
  const numbers = sentences
    .filter((sentence) => CHANGING.test(sentence))
    .flatMap((sentence) => [...sentence.matchAll(REFERENCE)].map((match) => match[1] ?? ''));
  return [...new Set(numbers)].filter(Boolean);
}

function required(found: string | undefined, name: string): string {
  if (found === undefined) throw new Error(`${name} does not open with "# NNNN — Title".`);
  return found;
}

export function readRecord(file: DecisionFile): DecisionRecord {
  return {
    number: required(FILE_NAME.exec(file.name)?.[1], file.name),
    name: file.name,
    title: required(TITLE.exec(file.text.split('\n')[0] ?? '')?.[1], file.name),
    changes: numbersChanged(file.text),
  };
}

function changedBy(records: readonly DecisionRecord[]): ReadonlyMap<string, readonly string[]> {
  const byNumber = new Map<string, string[]>();
  for (const record of records) {
    for (const changed of record.changes) {
      byNumber.set(changed, [...(byNumber.get(changed) ?? []), record.number]);
    }
  }
  return byNumber;
}

export function unknownNumbers(records: readonly DecisionRecord[]): readonly string[] {
  const known = new Set(records.map((record) => record.number));
  return records.flatMap((record) =>
    record.changes
      .filter((changed) => !known.has(changed))
      .map((changed) => `${record.name} changes decisions/${changed}, which does not exist`),
  );
}

export function decisionIndex(records: readonly DecisionRecord[]): GeneratedArtefact {
  const changers = changedBy(records);
  const link = (number: string): string => {
    const name = records.find((record) => record.number === number)?.name ?? '';
    return `[${number}](${name})`;
  };
  const rows = [...records]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((record) => {
      const later = (changers.get(record.number) ?? []).map(link).join(', ');
      return `| ${link(record.number)} | ${record.title} | ${later} |`;
    });
  const table = ['| Record | Title | Changed by |', '| --- | --- | --- |', ...rows];
  return { path: INDEX_PATH, contents: `${HEADER}\n${table.join('\n')}\n` };
}
